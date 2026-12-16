import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  FileText,
  FolderOpen,
  Info,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAssistant } from '../hooks/useAssistant';
import assistantService from '../services/assistantService';
import PageHeader from '../components/PageHeader';
import Button from '../components/Button';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import CitationPanel from '../components/assistant/CitationPanel';
import DocumentRepositoryTab from '../components/assistant/DocumentRepositoryTab';
import DocumentUploadModal from '../components/assistant/DocumentUploadModal';

const CATEGORY_FILTERS = [
  { value: 'all', label: 'All Categories' },
  { value: 'academic_rules', label: 'Academic Rules' },
  { value: 'fees', label: 'Fees & Finance' },
  { value: 'hostel', label: 'Hostel & Mess' },
  { value: 'exam_policy', label: 'Exam Policy' },
  { value: 'placement_policy', label: 'Placement Policy' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'other', label: 'Other' },
];

function MessageContentWithCitations({ content, onCiteClick }) {
  const parts = String(content || '').split(/(\[\d+\])/g);
  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed">
      {parts.map((part, idx) => {
        const match = /^\[(\d+)\]$/.exec(part);
        if (!match) return <span key={idx}>{part}</span>;
        const num = Number(match[1]);
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCiteClick?.(num);
            }}
            className="mx-0.5 inline-flex items-center rounded bg-blue-100 px-1.5 py-0.5 font-mono text-xs font-bold text-blue-700 hover:bg-blue-200"
          >
            [{num}]
          </button>
        );
      })}
    </div>
  );
}

export default function AssistantPage() {
  const { isAuthenticated, hasRole } = useAuth();
  const isStaff = hasRole('faculty', 'super_admin');

  const {
    messages,
    selectedMessage,
    setSelectedMessageId,
    activeCitationIndex,
    setActiveCitationIndex,
    asking,
    fallbackMode,
    categoryFilter,
    setCategoryFilter,
    suggestions,
    documents,
    departments,
    docStatusFilter,
    setDocStatusFilter,
    docSearch,
    setDocSearch,
    loadingDocs,
    error,
    askQuestion,
    refreshDocuments,
    clearChat,
  } = useAssistant();

  const [activeTab, setActiveTab] = useState('chat');
  const [input, setInput] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [banner, setBanner] = useState('');

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!input.trim() || asking) return;
    const q = input;
    setInput('');
    await askQuestion(q);
  };

  const handleIngestDocument = async (payload) => {
    const doc = await assistantService.ingestDocument(payload);
    setBanner(`Indexed "${doc.title}" (${doc.chunk_count} searchable chunks).`);
    await refreshDocuments();
  };

  const handleToggleStatus = async (docId, nextStatus) => {
    try {
      const updated = await assistantService.updateDocumentStatus(docId, nextStatus);
      setBanner(`"${updated.title}" marked as ${updated.status}.`);
      await refreshDocuments();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to update status');
    }
  };

  const handleDeleteDoc = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}" from the Knowledge Base?`)) return;
    try {
      await assistantService.deleteDocument(doc.id);
      setBanner(`Deleted "${doc.title}".`);
      await refreshDocuments();
    } catch (err) {
      setBanner(err?.response?.data?.error?.message || 'Failed to delete document');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI College Document Assistant"
        subtitle="Ask questions grounded strictly in active official campus handbooks, fee circulars, and exam rules."
        badge={<Badge variant="primary">Hybrid RAG + Citations</Badge>}
        actions={
          isAuthenticated && (
            <div className="flex flex-wrap items-center gap-2">
              {messages.length > 0 && activeTab === 'chat' && (
                <Button variant="secondary" size="sm" onClick={clearChat}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  New Chat
                </Button>
              )}
              {isStaff && (
                <Button size="sm" onClick={() => setUploadOpen(true)}>
                  <FolderOpen className="h-4 w-4" />
                  Upload Policy PDF
                </Button>
              )}
            </div>
          )
        }
      />

      {banner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {!isAuthenticated ? (
        <EmptyState
          icon={Bot}
          title="Sign in to ask the Document Assistant"
          description="Log in with your CampusPulse account to query active 2026-27 college handbooks and fee circulars with page citations."
          action={
            <Link to="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Tab Bar */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === 'chat'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Ask Assistant
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === 'documents'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="h-4 w-4" />
              {isStaff ? 'Document Repository' : 'Active Official Documents'}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'documents'
                    ? 'bg-blue-500 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {documents.length}
              </span>
            </button>
          </div>

          {activeTab === 'chat' ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left — Chat Workspace */}
              <div className="flex min-h-[540px] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-blue-600" />
                    <span className="text-sm font-bold text-slate-900">Policy Q&amp;A</span>
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    {CATEGORY_FILTERS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {fallbackMode && (
                  <div className="flex items-center gap-2 border-b border-amber-100 bg-amber-50/70 px-4 py-2 text-xs text-amber-800">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Running in local keyword retrieval mode (add <code>GEMINI_API_KEY</code> in{' '}
                      <code>server/.dev.vars</code> for full semantic Gemini synthesis).
                    </span>
                  </div>
                )}

                {error && (
                  <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                        <Bot className="h-6 w-6" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        Ask About Official Campus Policies
                      </h3>
                      <p className="mt-1 max-w-md text-xs text-slate-500">
                        Answers are retrieved strictly from active 2026-27 documents with page-level
                        citations. Archived circulars are automatically excluded.
                      </p>

                      <div className="mt-5 flex max-w-lg flex-wrap justify-center gap-2">
                        {suggestions.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => askQuestion(prompt)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isUser = msg.role === 'user';
                      const isSelected = selectedMessage?.id === msg.id;
                      const isRefusal = !isUser && !msg.wasAnswered && !msg.isError;

                      return (
                        <div
                          key={msg.id}
                          onClick={() => {
                            if (!isUser) {
                              setSelectedMessageId(msg.id);
                              setActiveCitationIndex(msg.sources?.length ? 1 : null);
                            }
                          }}
                          className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                              isUser
                                ? 'bg-blue-600 text-white'
                                : isRefusal
                                  ? 'cursor-pointer border border-amber-200 bg-amber-50 text-amber-900'
                                  : isSelected
                                    ? 'cursor-pointer border border-blue-300 bg-slate-50 text-slate-900 ring-2 ring-blue-500/10'
                                    : 'cursor-pointer border border-slate-200 bg-slate-50 text-slate-900'
                            }`}
                          >
                            {isUser ? (
                              <p className="text-sm">{msg.content}</p>
                            ) : (
                              <div className="space-y-2">
                                <MessageContentWithCitations
                                  content={msg.content}
                                  onCiteClick={(num) => {
                                    setSelectedMessageId(msg.id);
                                    setActiveCitationIndex(num);
                                  }}
                                />
                                {msg.sources?.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
                                    <span>
                                      {msg.sources.length} source(s) • click{' '}
                                      <code className="font-mono">[#]</code> to inspect
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}

                  {asking && (
                    <div className="flex justify-start">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600">
                        Searching active college documents...
                      </div>
                    </div>
                  )}
                </div>

                <form
                  onSubmit={handleAsk}
                  className="flex items-center gap-2 border-t border-slate-100 p-3"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about attendance, fees, hostel curfew, CIE/SEE, or placements..."
                    className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                    disabled={asking}
                  />
                  <Button type="submit" disabled={asking || !input.trim()}>
                    <Send className="h-4 w-4" />
                    Ask
                  </Button>
                </form>
              </div>

              {/* Right — Referenced Sources Panel */}
              <div className="min-h-[340px] lg:col-span-5">
                <CitationPanel
                  sources={selectedMessage?.sources || []}
                  activeCitationIndex={activeCitationIndex}
                  onSelectCitation={setActiveCitationIndex}
                />
              </div>
            </div>
          ) : loadingDocs ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner label="Loading college policy documents..." />
            </div>
          ) : (
            <DocumentRepositoryTab
              documents={documents}
              isStaff={isStaff}
              statusFilter={docStatusFilter}
              onStatusFilterChange={setDocStatusFilter}
              search={docSearch}
              onSearchChange={setDocSearch}
              onOpenUpload={() => setUploadOpen(true)}
              onToggleStatus={handleToggleStatus}
              onDelete={handleDeleteDoc}
            />
          )}
        </>
      )}

      <DocumentUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        departments={departments}
        onSubmit={handleIngestDocument}
      />
    </div>
  );
}

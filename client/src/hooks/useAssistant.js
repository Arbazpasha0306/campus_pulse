import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import assistantService from '../services/assistantService';
import departmentService from '../services/departmentService';

export function useAssistant() {
  const { user, isAuthenticated, hasRole } = useAuth();
  const isStaff = hasRole('faculty', 'super_admin');

  const [messages, setMessages] = useState([]);
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [activeCitationIndex, setActiveCitationIndex] = useState(null);
  const [asking, setAsking] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [suggestions, setSuggestions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [docStatusFilter, setDocStatusFilter] = useState('all');
  const [docSearch, setDocSearch] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    departmentService
      .listDepartments()
      .then((list) => {
        if (active) setDepartments(list || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const refreshDocuments = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setDocuments([]);
      setSuggestions([]);
      setLoadingDocs(false);
      return;
    }

    setLoadingDocs(true);
    setError('');
    try {
      const [docs, sugs] = await Promise.all([
        assistantService.listDocuments({
          status: isStaff ? docStatusFilter : 'active',
          search: docSearch || undefined,
        }),
        assistantService.getSuggestedQuestions(),
      ]);
      setDocuments(docs || []);
      setSuggestions(sugs || []);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load knowledge base');
    } finally {
      setLoadingDocs(false);
    }
  }, [isAuthenticated, user, isStaff, docStatusFilter, docSearch]);

  useEffect(() => {
    refreshDocuments();
  }, [refreshDocuments]);

  const askQuestion = async (questionText) => {
    const trimmed = String(questionText || '').trim();
    if (!trimmed || asking) return null;

    const userMsgId = `u-${Date.now()}`;
    const userMsg = {
      id: userMsgId,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const history = messages.slice(-4).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setAsking(true);
    setError('');

    try {
      const res = await assistantService.ask({
        question: trimmed,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
        history,
      });

      if (res.mode === 'local_fallback') {
        setFallbackMode(true);
      }

      const botMsgId = `a-${Date.now()}`;
      const botMsg = {
        id: botMsgId,
        role: 'assistant',
        content: res.answer,
        mode: res.mode,
        wasAnswered: res.wasAnswered,
        sources: res.sources || [],
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, botMsg]);
      setSelectedMessageId(botMsgId);
      setActiveCitationIndex(res.sources?.length ? 1 : null);
      return botMsg;
    } catch (err) {
      const msg = err?.response?.data?.error?.message || 'Unable to query document assistant';
      setError(msg);
      const errMsg = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: msg,
        wasAnswered: false,
        isError: true,
        sources: [],
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
      return null;
    } finally {
      setAsking(false);
    }
  };

  const selectedMessage =
    messages.find((m) => m.id === selectedMessageId && m.role === 'assistant') ||
    [...messages].reverse().find((m) => m.role === 'assistant') ||
    null;

  return {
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
    setError,
    askQuestion,
    refreshDocuments,
    clearChat: () => {
      setMessages([]);
      setSelectedMessageId(null);
      setActiveCitationIndex(null);
    },
  };
}

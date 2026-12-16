import { useEffect } from 'react';
import { CheckCircle2, Download, Edit3, Paperclip, Pin, Trash2 } from 'lucide-react';
import { filesApi } from '../../services/api';
import Badge from '../Badge';
import Button from '../Button';
import Modal from '../Modal';
import { formatBytes, formatDateTime } from '../../utils/format';

export default function AnnouncementDetailModal({
  announcement,
  onClose,
  onMarkRead,
  canManage,
  onEdit,
  onDelete,
}) {
  useEffect(() => {
    if (announcement && !announcement.isRead && onMarkRead) {
      onMarkRead(announcement);
    }
  }, [announcement?.id]);

  if (!announcement) return null;

  const isMandatory = announcement.channel === 'mandatory';
  const targetLabel = announcement.is_campus_wide
    ? 'All Campus'
    : `${announcement.department_label || 'Targeted Dept'}${
        announcement.target_semesters?.length
          ? ` • Sem ${announcement.target_semesters.join(', ')}`
          : ''
      }`;

  return (
    <Modal
      isOpen={Boolean(announcement)}
      onClose={onClose}
      title={announcement.title}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {announcement.is_pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              <Pin className="h-3 w-3" /> Pinned
            </span>
          )}
          <Badge variant={isMandatory ? 'primary' : 'accent'}>
            {isMandatory ? 'Mandatory' : 'Club & General'}
          </Badge>
          <Badge variant={announcement.priority}>{announcement.priority}</Badge>
          <Badge>{announcement.category}</Badge>
          <Badge>{targetLabel}</Badge>
          {announcement.isRead && (
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" /> Read
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>
            Posted by <strong className="text-slate-800">{announcement.author_name}</strong>
          </span>
          <Badge variant={announcement.author_role}>{announcement.author_role}</Badge>
          <span>&bull; {formatDateTime(announcement.published_at || announcement.created_at)}</span>
        </div>

        <div className="whitespace-pre-line rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-800">
          {announcement.content || announcement.body}
        </div>

        {announcement.attachment_file_id && (
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center gap-2.5">
              <Paperclip className="h-4 w-4 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {announcement.attachment_name || 'Attached Document'}
                </p>
                {announcement.attachment_size && (
                  <p className="text-xs text-slate-500">
                    {formatBytes(announcement.attachment_size)}
                  </p>
                )}
              </div>
            </div>
            <a
              href={filesApi.getUrl(announcement.attachment_file_id, { download: true })}
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="primary" size="sm">
                <Download className="h-3.5 w-3.5" />
                Download
              </Button>
            </a>
          </div>
        )}

        {canManage && (
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onEdit(announcement);
              }}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Notice
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => onDelete(announcement.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

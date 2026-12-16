import { Paperclip, Pin } from 'lucide-react';
import Badge from '../Badge';
import { timeAgo } from '../../utils/format';

export default function AnnouncementCard({ item, onOpen }) {
  const isMandatory = item.channel === 'mandatory';
  const targetTags = [];

  if (item.is_campus_wide) {
    targetTags.push('All Campus');
  } else {
    const deptText = item.department_label || item.department_code || 'Targeted Dept';
    if (item.target_semesters?.length > 0) {
      targetTags.push(`${deptText} • Sem ${item.target_semesters.join(', ')}`);
    } else {
      targetTags.push(deptText);
    }
  }

  return (
    <article
      onClick={() => onOpen(item)}
      className={`group cursor-pointer rounded-2xl border bg-white p-5 shadow-sm transition hover:border-blue-300 ${
        item.isRead ? 'border-slate-200' : 'border-blue-200 ring-1 ring-blue-500/10'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {!item.isRead && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600"
            title="Unread notice"
          />
        )}
        {item.is_pinned && (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
            <Pin className="h-3 w-3" /> Pinned
          </span>
        )}
        <Badge variant={isMandatory ? 'primary' : 'accent'}>
          {isMandatory ? 'Mandatory' : 'Club & General'}
        </Badge>
        {item.priority === 'urgent' && <Badge variant="urgent">Urgent</Badge>}
        {targetTags.map((tag) => (
          <Badge key={tag} variant="default">
            {tag}
          </Badge>
        ))}
        <span className="ml-auto text-xs font-medium text-slate-400">
          {timeAgo(item.published_at || item.created_at)}
        </span>
      </div>

      <h3 className="mt-3 font-display text-base font-bold text-slate-900 transition group-hover:text-blue-600">
        {item.title}
      </h3>
      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.summary}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{item.author_name}</span>
          <Badge variant={item.author_role}>{item.author_role}</Badge>
        </div>

        <div className="flex items-center gap-3">
          {item.attachment_file_id && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
              <Paperclip className="h-3.5 w-3.5" />
              {item.attachment_name || 'Attachment'}
            </span>
          )}
          <span className="text-xs font-semibold text-blue-600 group-hover:underline">
            {item.isRead ? 'Read notice' : 'Mark as read'}
          </span>
        </div>
      </div>
    </article>
  );
}

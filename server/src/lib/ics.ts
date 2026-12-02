export interface IcsEventInput {
  id: string;
  title: string;
  description?: string;
  dueDate: Date;
  category: 'TASK' | 'MILESTONE';
}

function formatIcsDateUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildIcsFeed(calendarName: string, events: IcsEventInput[]): string {
  const nowStamp = formatIcsDateUtc(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GPMS//Group Project Management System//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const ev of events) {
    const start = formatIcsDateUtc(ev.dueDate);
    const endDate = new Date(ev.dueDate.getTime() + 60 * 60 * 1000);
    const end = formatIcsDateUtc(endDate);
    const prefix = ev.category === 'MILESTONE' ? '[Milestone] ' : '[Task] ';

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@gpms.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${start}`);
    lines.push(`DTEND:${end}`);
    lines.push(`SUMMARY:${escapeIcsText(prefix + ev.title)}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

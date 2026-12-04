import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Check, Copy, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import {
  ORGANIZATION_EMAIL,
  ORGANIZATION_LOCATION_LABEL,
  ORGANIZATION_TELEPHONE,
  TIKTOK_OFFICIAL_URL,
} from '@/lib/seo-catalog';

export default function ContactPage() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const mailtoHref = useMemo(() => {
    const cleanSubject = subject.trim() || 'Enquiry — The Missing Piece';
    const cleanBody = message.trim();
    const params = new URLSearchParams();
    params.set('subject', cleanSubject);
    if (cleanBody) params.set('body', cleanBody);
    return `mailto:${ORGANIZATION_EMAIL}?${params.toString().replace(/\+/g, '%20')}`;
  }, [subject, message]);

  const gmailHref = useMemo(() => {
    const cleanSubject = subject.trim() || 'Enquiry — The Missing Piece';
    const cleanBody = message.trim();
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      to: ORGANIZATION_EMAIL,
      su: cleanSubject,
    });
    if (cleanBody) params.set('body', cleanBody);
    return `https://mail.google.com/mail/?${params.toString()}`;
  }, [subject, message]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(ORGANIZATION_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      <section className="space-y-3">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#D4A437]">
          Contact The Missing Piece
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          Get in Touch With Our Team
        </h1>
        <p className="text-base sm:text-lg opacity-85 leading-relaxed max-w-2xl">
          Reach out for creator Stream Keys, TikTok LIVE overlay support, puzzle ideas, bug
          reports, or business enquiries.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <section className="md:col-span-2 rounded-2xl border border-[#F6C915]/25 bg-white/75 dark:bg-[#220838]/80 p-6 space-y-5">
          <h2 className="text-lg font-bold">Direct Contact Details</h2>
          <address className="not-italic space-y-4 text-sm">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                Primary Email
              </div>
              <div className="flex items-center justify-between gap-2">
                <a
                  href={`mailto:${ORGANIZATION_EMAIL}`}
                  className="inline-flex items-center gap-2 font-mono font-bold text-[#2B0938] dark:text-[#F6C915] hover:underline underline-offset-4 break-all"
                >
                  <Mail size={15} className="shrink-0" />
                  <span>{ORGANIZATION_EMAIL}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-xs font-semibold hover:bg-[#F6C915] hover:text-[#2B0938] transition-colors cursor-pointer"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                Studio Telephone
              </div>
              <a
                href={`tel:${ORGANIZATION_TELEPHONE.replace(/[^+\d]/g, '')}`}
                className="inline-flex items-center gap-2 font-semibold hover:underline underline-offset-4"
              >
                <Phone size={15} className="text-[#D4A437] shrink-0" />
                <span>{ORGANIZATION_TELEPHONE}</span>
              </a>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                Location
              </div>
              <div className="inline-flex items-center gap-2 opacity-90">
                <MapPin size={15} className="text-[#D4A437] shrink-0" />
                <span>{ORGANIZATION_LOCATION_LABEL}</span>
              </div>
            </div>
          </address>

          <div className="pt-4 border-t border-current/10 space-y-2 text-xs opacity-80">
            <p>
              Official TikTok channel:{' '}
              <a
                href={TIKTOK_OFFICIAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline underline-offset-4"
              >
                @MissingPiecePuzzles
              </a>
            </p>
            <p>
              Read our{' '}
              <Link to="/about" className="font-bold underline underline-offset-4">
                About page
              </Link>{' '}
              and{' '}
              <Link to="/terms" className="font-bold underline underline-offset-4">
                Terms of Service
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="md:col-span-3 rounded-2xl border border-[#F6C915]/25 bg-white/75 dark:bg-[#220838]/80 p-6 space-y-4">
          <h2 className="text-lg font-bold">Compose an Email</h2>
          <div className="space-y-3">
            <div>
              <label htmlFor="contact-page-subject" className="block text-xs font-semibold mb-1">
                Subject
              </label>
              <input
                id="contact-page-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Stream Key request, bug report, or puzzle suggestion"
                className="w-full rounded-xl border border-[#2B0938]/20 dark:border-[#F6C915]/25 bg-white dark:bg-[#12031f] px-3.5 py-2.5 text-sm text-[#2B0938] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F6C915]"
              />
            </div>
            <div>
              <label htmlFor="contact-page-message" className="block text-xs font-semibold mb-1">
                Message
              </label>
              <textarea
                id="contact-page-message"
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us how we can help..."
                className="w-full rounded-xl border border-[#2B0938]/20 dark:border-[#F6C915]/25 bg-white dark:bg-[#12031f] px-3.5 py-2.5 text-sm text-[#2B0938] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F6C915] resize-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href={mailtoHref}
              className="flex-1 min-w-[200px] py-3 px-4 rounded-xl bg-[#F6C915] hover:brightness-105 text-[#1D0830] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <Mail size={16} />
              <span>Open in Mail App</span>
            </a>
            <a
              href={gmailHref}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-4 rounded-xl border border-current/25 hover:bg-black/5 dark:hover:bg-white/10 font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Open in Gmail</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold hover:underline underline-offset-4"
        >
          Return to Homepage <ArrowUpRight size={15} />
        </Link>
      </div>
    </main>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { api } from "../auth.js";
import { dateTimeFmt } from "../utils/format.js";
import { showError, showSuccess } from "../utils/swal.js";
import { Pager, SearchBox } from "./Users.jsx";
import "./pages.css";
import "./Users.css";
import "./Inquiries.css";
import "./Inbox.css";

const PAGE_SIZES = [10, 25, 50];
const COMPACT_QUERY = "(max-width: 960px)";

function useCompactInbox() {
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.matchMedia(COMPACT_QUERY).matches
  );

  useEffect(() => {
    const media = window.matchMedia(COMPACT_QUERY);
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return compact;
}

export default function Inbox() {
  const { token } = useOutletContext();
  const [params, setParams] = useSearchParams();

  const query = params.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const pageSize = PAGE_SIZES.find((size) => String(size) === params.get("size")) ?? PAGE_SIZES[0];
  const directoryRef = useRef(null);

  const updateParams = useCallback(
    (changes) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === "") next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );

  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState({
    can_reply: false,
  });
  const [list, setList] = useState({ status: "loading", rows: [], pagination: null, error: "" });
  const [selected, setSelected] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [searchKey, setSearchKey] = useState(0);
  const silentReload = useRef(false);
  const compact = useCompactInbox();

  useEffect(() => {
    const timer = window.setInterval(() => {
      silentReload.current = true;
      setReloadKey((k) => k + 1);
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closeMessage();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  useEffect(() => {
    if (!compact || !selected) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [compact, selected]);

  useEffect(() => {
    let cancelled = false;
    const silent = silentReload.current;
    silentReload.current = false;
    if (!silent) setList((prev) => ({ ...prev, status: "loading" }));

    const search = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      status: "all",
    });
    if (query) search.set("q", query);

    api(`/api/admin/mailbox?${search}`, { token })
      .then((data) => {
        if (cancelled) return;
        if (data.stats) setStats((prev) => ({ ...prev, ...data.stats }));
        setList({
          status: "ready",
          rows: data.rows || [],
          pagination: data.pagination || null,
          error: "",
        });
      })
      .catch((error) => {
        if (cancelled) return;
        if (silent) return;
        setList({ status: "error", rows: [], pagination: null, error: error.message });
      });

    return () => {
      cancelled = true;
    };
  }, [token, page, pageSize, query, reloadKey]);

  const lastPage = list.pagination?.totalPages ?? 0;
  useEffect(() => {
    if (list.status === "ready" && lastPage > 0 && page > lastPage) {
      updateParams({ page: lastPage > 1 ? lastPage : null });
    }
  }, [list.status, lastPage, page, updateParams]);

  const goToPage = (next) => {
    updateParams({ page: next > 1 ? next : null });
    const card = directoryRef.current;
    if (card && card.getBoundingClientRect().top < 0) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const onSearch = useCallback((value) => updateParams({ q: value, page: null }), [updateParams]);
  const clearSearch = () => {
    onSearch("");
    setSearchKey((k) => k + 1);
  };

  const showSkeleton = list.status === "loading" && list.rows.length === 0;
  const refreshing = list.status === "loading" && !showSkeleton;

  const openSeq = useRef(0);

  const closeMessage = () => {
    openSeq.current += 1;
    setSelected(null);
    setOpeningId(null);
  };

  const openMessage = async (row) => {
    const seq = ++openSeq.current;
    setSelected(row);
    setOpeningId(row.id);
    try {
      const fresh = await api(`/api/admin/mailbox/${row.id}`, { token });
      if (seq !== openSeq.current) return;
      setSelected(fresh);
      if (!row.is_read) {
        setList((prev) => ({
          ...prev,
          rows: prev.rows.map((item) => (item.id === row.id ? { ...item, is_read: true } : item)),
        }));
        setReloadKey((k) => k + 1);
      }
    } catch (error) {
      if (seq !== openSeq.current) return;
      setSelected(null);
      await showError("Couldn't open message", error.message || "Please try again.");
    } finally {
      if (seq === openSeq.current) setOpeningId(null);
    }
  };

  const onSaved = (updated) => {
    setSelected((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
    setList((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)),
    }));
    setReloadKey((k) => k + 1);
  };

  const detail = selected ? (
    <MailPane
      key={selected.id}
      message={selected}
      token={token}
      canReply={stats.can_reply}
      opening={openingId === selected.id}
      onBack={closeMessage}
      onSaved={onSaved}
    />
  ) : (
    <div className="inbox-empty-detail">
      <span className="directory__state-icon">
        <InboxIcon />
      </span>
      <p className="directory__state-title">Select a message</p>
      <p className="directory__state-hint">Choose a card on the left to read it and send a reply.</p>
    </div>
  );

  const readerOpen = compact && Boolean(selected);

  return (
    <section className="page users inbox">
      <div
        className={`directory${refreshing ? " is-refreshing" : ""}`}
        ref={directoryRef}
      >
        <div className="directory__bar">
          <div className="directory__tools">
            <SearchBox
              key={searchKey}
              value={query}
              onSearch={onSearch}
              placeholder="Search messages…"
            />
          </div>
        </div>

        <div className={`inbox-split${selected ? " has-selection" : ""}`}>
          <div className="inbox-split__list">
            {list.status === "error" ? (
              <div className="directory__state">
                <span className="directory__state-icon directory__state-icon--danger">
                  <AlertIcon />
                </span>
                <p className="directory__state-title">Couldn't load messages</p>
                <p className="directory__state-hint">{list.error}</p>
                <button type="button" className="btn" onClick={() => setReloadKey((k) => k + 1)}>
                  Try again
                </button>
              </div>
            ) : showSkeleton ? (
              <MailCards rows={null} />
            ) : list.rows.length === 0 ? (
              <div className="directory__state">
                <span className="directory__state-icon">{query ? <SearchIcon /> : <InboxIcon />}</span>
                <p className="directory__state-title">{query ? "No matches found" : "No messages yet"}</p>
                <p className="directory__state-hint">
                  {query ? `Nothing matches “${query}”.` : "Mail sent to the WAROM main inbox will appear here."}
                </p>
                {query && (
                  <button type="button" className="btn" onClick={clearSearch}>
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <MailCards rows={list.rows} selectedId={selected?.id} onView={openMessage} />
            )}

            {list.pagination && list.pagination.total > 0 && list.status !== "error" && (
              <Pager
                pagination={list.pagination}
                onPage={goToPage}
                onPageSize={(size) => updateParams({ size: size === PAGE_SIZES[0] ? null : size, page: null })}
              />
            )}
          </div>

          {readerOpen ? null : (
            <aside className="inbox-split__detail" aria-live="polite">
              {detail}
            </aside>
          )}
        </div>
      </div>
      {readerOpen
        ? createPortal(
            <aside className="inbox-split__detail is-reader" role="dialog" aria-modal="true" aria-labelledby="inbox-title" aria-live="polite">
              {detail}
            </aside>,
            document.body
          )
        : null}
    </section>
  );
}

function MailCards({ rows, selectedId, onView }) {
  const items = rows ?? Array.from({ length: 5 }, (_, index) => ({ id: `skeleton-${index}` }));

  return (
    <div className="inbox-cards">
      {items.map((row, index) =>
        rows ? (
          <article
            key={row.id}
            className={`inbox-card${!row.is_read ? " is-unread" : ""}${selectedId === row.id ? " is-selected" : ""}`}
            style={{ "--i": index }}
          >
            <button
              type="button"
              className="inbox-card__open"
              onClick={() => onView(row)}
              aria-label={`Open message from ${row.from_name || row.from_email || "sender"}`}
            >
              <span className="inquiries__avatar" aria-hidden="true">
                {(row.from_name || row.from_email || "?").charAt(0).toUpperCase()}
              </span>
              <span className="inbox-card__body">
                <span className="inbox-card__top">
                  <strong>{row.from_name || row.from_email || "Unknown sender"}</strong>
                  <time dateTime={row.received_at || undefined}>
                    {row.received_at ? dateTimeFmt.format(new Date(row.received_at)) : "—"}
                  </time>
                </span>
                <span className="inbox-card__from">
                  {row.from_email || "No address"}
                </span>
                <span className="inbox-card__subject">
                  {row.subject}
                  {row.has_attachments ? <span className="inbox__clip">Attachment</span> : null}
                </span>
                <span className="inbox-card__preview">{row.preview || "No preview"}</span>
              </span>
              <span className={`inq-status inq-status--${row.replied_at ? "replied" : row.is_read ? "read" : "new"}`}>
                {row.replied_at ? "Replied" : row.is_read ? "Read" : "Unread"}
              </span>
            </button>
          </article>
        ) : (
          <div key={row.id} className="inbox-card inbox-card--skeleton" aria-hidden="true">
            <span className="skeleton skeleton--avatar" />
            <span className="inbox-card__body">
              <span className="skeleton skeleton--name" />
              <span className="skeleton skeleton--line" />
              <span className="skeleton skeleton--line" />
            </span>
          </div>
        )
      )}
    </div>
  );
}

function MailPane({ message, token, canReply, opening, onBack, onSaved }) {
  const [reply, setReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [marking, setMarking] = useState(false);

  const downloadAttachment = async (file) => {
    try {
      const response = await fetch(`/api/admin/mailbox/${message.id}/attachments/${file.index}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename || "attachment";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      await showError("Couldn't download attachment", error.message || "Please try again.");
    }
  };

  const markUnread = async () => {
    setMarking(true);
    try {
      const updated = await api(`/api/admin/mailbox/${message.id}`, {
        token,
        method: "PATCH",
        body: { is_read: false },
      });
      onSaved(updated);
    } catch (error) {
      await showError("Couldn't mark unread", error.message || "Please try again.");
    } finally {
      setMarking(false);
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!reply.trim() || !canReply || message.can_reply === false) return;
    setSaving(true);
    try {
      const updated = await api(`/api/admin/mailbox/${message.id}/reply`, {
        token,
        method: "POST",
        body: { text: reply.trim() },
      });
      onSaved(updated);
      setReply("");
      await showSuccess("Reply sent", "Your reply was sent from the main inbox.");
    } catch (error) {
      await showError("Couldn't send reply", error.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const visibleAttachments = (message.attachments || []).filter((file) => !file.inline);
  const replyLocked = message.can_reply === false;
  const replyEnabled = canReply && !replyLocked && !message.replied_at;

  return (
    <form className="inquiry-dialog inbox-dialog inbox-pane" onSubmit={sendReply} noValidate>
      <button type="button" className="inbox-pane__close" onClick={onBack} aria-label="Close message">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <header className="inquiry-dialog__head">
        <div className="inquiry-dialog__intro">
          <div className="inquiry-dialog__top">
            <h2 id="inbox-title" className="inbox-pane__title">
              {message.subject}
            </h2>
            <span className={`inq-status inq-status--${message.replied_at ? "replied" : message.is_read ? "read" : "new"}`}>
              {message.replied_at ? "Replied" : message.is_read ? "Read" : "Unread"}
            </span>
          </div>
          <p className="inquiry-dialog__meta">
            From <strong>{message.from_name || message.from_email || "Unknown sender"}</strong>
            {message.from_email ? (
              <>
                {" "}
                ·{" "}
                {replyLocked ? (
                  message.from_email
                ) : (
                  <a href={`mailto:${message.from_email}`}>{message.from_email}</a>
                )}
              </>
            ) : null}
            {message.received_at ? ` · ${dateTimeFmt.format(new Date(message.received_at))}` : ""}
          </p>
        </div>
      </header>

      <div className="inquiry-dialog__message inbox-dialog__body">
        <h3>Message</h3>
        {opening ? (
          <p>Loading message…</p>
        ) : message.html_body ? (
          <iframe
            className="inbox-dialog__html"
            title="Email body"
            sandbox=""
            srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font:15px/1.55 system-ui,sans-serif;color:#1c1916;word-break:break-word} img{max-width:100%;height:auto}</style></head><body>${message.html_body}</body></html>`}
          />
        ) : (
          <p>{message.text_body || "This message has no readable body."}</p>
        )}

        {visibleAttachments.length > 0 && (
          <div className="inbox-dialog__attachments">
            <h3>Attachments</h3>
            <ul>
              {visibleAttachments.map((file) => (
                <li key={`${file.index}-${file.filename}`}>
                  <button type="button" className="btn" onClick={() => downloadAttachment(file)}>
                    {file.filename}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="inbox-pane__footer">
        <div className="inbox-pane__reply">
          <label className="inquiry-dialog__notes" htmlFor="inbox-reply">
            <span>Reply</span>
            <textarea
              id="inbox-reply"
              rows={2}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              placeholder={
                replyLocked
                  ? "Replies are disabled for this message."
                  : canReply
                    ? "Write a reply from the main inbox…"
                    : "SMTP is not configured, so replies are disabled."
              }
              disabled={!replyEnabled || saving}
              readOnly={Boolean(message.replied_at) || replyLocked}
            />
            {replyLocked ? (
              <em className="inquiry-dialog__hint">Replies are disabled for this message.</em>
            ) : message.replied_at ? (
              <em className="inquiry-dialog__hint">
                Replied {dateTimeFmt.format(new Date(message.replied_at))}.
              </em>
            ) : null}
          </label>
        </div>

        <div className="inbox-pane__actions">
          <button type="button" className="btn" onClick={markUnread} disabled={saving || marking || !message.is_read}>
            {marking ? "Saving…" : "Mark unread"}
          </button>
          <button
            type="submit"
            className="inbox-pane__send"
            disabled={saving || marking || !replyEnabled || !reply.trim()}
          >
            {saving ? "Sending…" : "Send reply"}
          </button>
        </div>
      </div>
    </form>
  );
}

const svgProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

function InboxIcon() {
  return (
    <svg {...svgProps}>
      <path d="M4 6h16v12H4z" />
      <path d="m4 10 8 5 8-5" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5M12 16.5h.01" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </svg>
  );
}

import { useCallback, useState } from "react";
import API from "../api/axios";

/**
 * useEmail
 *
 * Backend routes used:
 *  - GET  /api/v1/emails               -> list (supports params)
 *  - GET  /api/v1/emails/{id}          -> show (email with recipients + attachments)
 *  - POST /api/v1/emails               -> create + send (multipart for attachments)
 *  - GET  /api/v1/emails/attachments/{id} -> download attachment (blob)
 *
 * sendEmail(payload, opts)
 *  payload shape (recommended):
 *   {
 *     subject: string,
 *     email_body: string,
 *     recipients: [ "a@b.com" ] OR [ { email: "a@b.c", user_id: 12 } ],
 *     requester_id: number|null,
 *     requester_email: string|null,
 *     attachments: File[] // optional
 *
 *     // new fields:
 *     send_mode: "recipients" | "requester" | "both"   // optional, default "recipients"
 *     // OR boolean flags:
 *     send_to_recipients: true|false
 *     send_to_requester: true|false
 *   }
 *
 * opts:
 *  - onUploadProgress: fn({ loaded, total, percent })
 *  - autoMultipart: boolean (default true) - if true and attachments present, use FormData
 *  - debug: boolean
 */
export default function useEmail() {
  // data
  const [emails, setEmails] = useState([]);
  const [email, setEmail] = useState(null);

  // list state
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(null);

  // single email state
  const [loading, setLoading] = useState(false);

  // send state
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // status
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const clearStatus = useCallback(() => {
    setError(null);
    setSuccess(null);
    setUploadProgress(0);
    setLoading(false);
    setListLoading(false);
    setSending(false);
  }, []);

  // ---------- helpers ----------
  const _normalizeResponse = (res) => {
    if (!res) return res;
    return res?.data?.data ?? res?.data ?? res;
  };

  const _getErrorMessage = (err, fallback) =>
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback;

  // ---------- list emails ----------
  const listEmails = useCallback(async (params = { limit: 50, offset: 0 }) => {
    setListLoading(true);
    setListError(null);
    try {
      const res = await API.get("/api/v1/emails", { params });
      const payload = _normalizeResponse(res);
      // save list array if server returns array or payload.data
      const arr =
        (Array.isArray(payload) && payload) ||
        (payload && Array.isArray(payload.data) && payload.data) ||
        (payload &&
          payload.emails &&
          Array.isArray(payload.emails) &&
          payload.emails) ||
        [];
      setEmails(arr);
      setListLoading(false);
      return payload;
    } catch (err) {
      setListLoading(false);
      const msg = _getErrorMessage(err, "Failed to fetch emails");
      setListError(msg);
      throw err;
    }
  }, []);

  // ---------- get single email ----------
  const getEmail = useCallback(async (id) => {
    if (!id) {
      const e = new Error("Missing email id");
      setError(e.message);
      throw e;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(`/api/v1/emails/${encodeURIComponent(id)}`);
      const payload = _normalizeResponse(res);
      // payload expected to be { email: {...}, recipients: [...], attachments: [...] } or similar
      setEmail(payload);
      setLoading(false);
      return payload;
    } catch (err) {
      setLoading(false);
      const msg = _getErrorMessage(err, "Failed to fetch email");
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- send/create email ----------
  const sendEmail = useCallback(async (payload = {}, opts = {}) => {
    /**
     * payload:
     *  { subject, email_body, recipients, requester_id, requester_email, attachments,
     *    send_mode, send_to_recipients, send_to_requester }
     *
     * opts:
     *  { onUploadProgress, autoMultipart = true, debug = false }
     */
    setSending(true);
    setError(null);
    setSuccess(null);
    setUploadProgress(0);

    const { onUploadProgress, autoMultipart = true, debug = false } = opts;

    // Log incoming payload and opts
    // eslint-disable-next-line no-console
    console.log(
      "[useEmail] sendEmail called. payload:",
      payload,
      "opts:",
      opts
    );

    if (debug) {
      // eslint-disable-next-line no-console
      console.debug(
        "[useEmail] sendEmail payload (debug):",
        payload,
        "opts:",
        opts
      );
    }

    try {
      // If attachments present and autoMultipart true -> FormData POST
      const files = payload.attachments ?? payload.files ?? null;
      let res;

      if (autoMultipart && files && Array.isArray(files) && files.length > 0) {
        const fd = new FormData();

        // Append JSON/simple fields. Keep structure similar to backend expectation.
        const simpleFields = {
          subject: payload.subject,
          email_body: payload.email_body,
          requester_id: payload.requester_id ?? null,
          requester_email: payload.requester_email ?? null,
        };

        Object.entries(simpleFields).forEach(([k, v]) => {
          if (v === undefined || v === null) return;
          fd.append(k, String(v));
        });

        // recipients: send as JSON string (backend accepts JSON body)
        if (payload.recipients) {
          try {
            fd.append(
              "recipients",
              typeof payload.recipients === "string"
                ? payload.recipients
                : JSON.stringify(payload.recipients)
            );
          } catch {
            if (Array.isArray(payload.recipients)) {
              fd.append("recipients", JSON.stringify(payload.recipients));
            }
          }
        }

        // append send_mode or boolean flags
        if (payload.send_mode) {
          fd.append("send_mode", String(payload.send_mode));
        } else {
          if (payload.send_to_recipients !== undefined) {
            fd.append("send_to_recipients", String(payload.send_to_recipients));
          }
          if (payload.send_to_requester !== undefined) {
            fd.append("send_to_requester", String(payload.send_to_requester));
          }
        }

        // append files
        files.forEach((f, idx) => {
          // backend expects 'attachments[]'
          fd.append("attachments[]", f, f.name || `attachment-${idx}`);
        });

        // --- Console the FormData contents (showing file names/types/sizes) ---
        // eslint-disable-next-line no-console
        console.log("[useEmail] FormData entries:");
        // Note: iterating FormData.entries() will provide File objects for file fields in browser
        for (const pair of fd.entries()) {
          const key = pair[0];
          const val = pair[1];
          if (typeof File !== "undefined" && val instanceof File) {
            // eslint-disable-next-line no-console
            console.log(
              `  ${key}: File { name: ${val.name}, type: ${val.type}, size: ${val.size} }`
            );
          } else {
            // eslint-disable-next-line no-console
            console.log(`  ${key}:`, val);
          }
        }

        // axios config for upload progress
        const cfg = {
          onUploadProgress: (ev) => {
            const loaded = ev.loaded || 0;
            const total = ev.total || 0;
            const pct = total ? Math.round((loaded / total) * 100) : 0;
            setUploadProgress(pct);
            if (typeof onUploadProgress === "function") {
              onUploadProgress({ loaded, total, percent: pct });
            }
          },
          headers: {}, // do NOT set Content-Type for FormData
        };

        // eslint-disable-next-line no-console
        console.log("[useEmail] Sending FormData POST to /api/v1/emails ...");
        res = await API.post("/api/v1/emails", fd, cfg);
      } else {
        // JSON POST (no attachments)
        const body = {
          subject: payload.subject,
          email_body: payload.email_body,
          recipients: payload.recipients,
          requester_id: payload.requester_id ?? null,
          requester_email: payload.requester_email ?? null,
        };

        // include send_mode / flags
        if (payload.send_mode) {
          body.send_mode = payload.send_mode;
        } else {
          if (payload.send_to_recipients !== undefined) {
            body.send_to_recipients = payload.send_to_recipients;
          }
          if (payload.send_to_requester !== undefined) {
            body.send_to_requester = payload.send_to_requester;
          }
        }

        // Log JSON body about to be sent
        // eslint-disable-next-line no-console
        console.log("[useEmail] JSON body to be sent:", body);

        res = await API.post("/api/v1/emails", body, {
          headers: { "Content-Type": "application/json" },
          onUploadProgress: onUploadProgress
            ? (ev) => {
                const loaded = ev.loaded || 0;
                const total = ev.total || 0;
                const pct = total ? Math.round((loaded / total) * 100) : 0;
                setUploadProgress(pct);
                onUploadProgress({ loaded, total, percent: pct });
              }
            : undefined,
        });
      }

      // Log raw axios response
      // eslint-disable-next-line no-console
      console.log("[useEmail] axios response:", res);

      const payloadRes = _normalizeResponse(res);

      // Log normalized payload
      // eslint-disable-next-line no-console
      console.log("[useEmail] normalized response payload:", payloadRes);

      setSending(false);
      setUploadProgress(0);
      setSuccess((payloadRes && payloadRes.message) || "Email sent");
      return payloadRes;
    } catch (err) {
      // Log error details (including server response body if present)
      // eslint-disable-next-line no-console
      console.error("[useEmail] sendEmail error:", err);
      try {
        // eslint-disable-next-line no-console
        console.error("[useEmail] error.response?.data:", err?.response?.data);
      } catch (ignore) {}

      setSending(false);
      setUploadProgress(0);
      const msg = _getErrorMessage(err, "Failed to send email");
      setError(msg);
      throw err;
    }
  }, []);

  // ---------- download attachment ----------
  const downloadAttachment = useCallback(async (attachmentId, opts = {}) => {
    if (!attachmentId) {
      const e = new Error("Missing attachment id");
      setError(e.message);
      throw e;
    }
    const { autoDownload = true, filename = null } = opts;
    try {
      const res = await API.get(
        `/api/v1/emails/attachments/${encodeURIComponent(attachmentId)}`,
        {
          responseType: "blob",
        }
      );

      const blob = res && res.data ? res.data : res;
      if (!blob) throw new Error("Empty file data");

      if (autoDownload) {
        // Attempt to infer filename: prefer opts.filename -> Content-Disposition -> fallback to attachmentId
        let outName = filename;
        try {
          const cd =
            res.headers &&
            (res.headers["content-disposition"] ||
              res.headers["Content-Disposition"]);
          if (!outName && cd) {
            const m = cd.match(/filename\*?=(?:UTF-8'')?["']?([^;"']+)/i);
            if (m && m[1]) {
              outName = decodeURIComponent(m[1]);
            }
          }
        } catch (e) {
          // ignore
        }
        if (!outName) outName = `attachment-${attachmentId}`;

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = outName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        return { ok: true, filename: outName };
      } else {
        return blob;
      }
    } catch (err) {
      const msg = _getErrorMessage(err, "Failed to download attachment");
      setError(msg);
      throw err;
    }
  }, []);

  return {
    // data
    emails,
    email,
    setEmails,
    setEmail,

    // list
    listEmails,
    listLoading,
    listError,

    // single
    getEmail,
    loading,

    // send/create
    sendEmail,
    sending,
    uploadProgress,

    // attachments
    downloadAttachment,

    // status
    error,
    success,
    clearStatus,
  };
}

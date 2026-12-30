"use client";
import Records from "./records";
import { useEffect, useState } from "react";

export default function TaskBoard({ tasks, profile, api, t, submit }) {
  const [roster, setRoster] = useState([]),
    [notices, setNotices] = useState([]),
    [error, setError] = useState("");
  const delegate = profile.grants?.includes("tasks.c");
  const reviewerGrant = profile.grants?.includes("tasks.u");
  const supervisor = profile.is_supervisor || profile.is_manager || delegate;
  useEffect(() => {
    async function refresh() {
      setNotices(await api("notices/"));
      if (supervisor || reviewerGrant) setRoster(await api("task-roster/"));
    }
    refresh().catch((err) => setError(err.message));
  }, [profile.username, tasks]);
  const actions = {
    submit: t("ارسال برای بررسی", "Submit for review"),
    approve: t("تأیید نهایی", "Approve"),
    return: t("بازگشت برای اصلاح", "Return for correction"),
    reassign: t("تغییر مسئول", "Reassign"),
    assigned: t("واگذار شده", "Assigned"),
    submitted: t("منتظر تأیید", "Awaiting review"),
    returned: t("نیاز به اصلاح", "Correction requested"),
    approved: t("تأیید شده", "Approved"),
  };
  const names = new Map(roster.map((user) => [user.id, user.username]));
  const options = roster.map((user) => (
    <option key={user.id} value={user.id}>
      {user.username}
    </option>
  ));
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {supervisor && (
        <>
          <button
            type="button"
            className="addAction"
            onClick={(e) =>
              e.currentTarget.nextElementSibling
                ?.querySelector("input,select")
                ?.focus()
            }
          >
            {t("افزودن کار", "Assign work")}
          </button>
          <form
            onSubmit={submit("tasks/", (values) => ({
              ...values,
              due_at: new Date(values.due_at).toISOString(),
            }))}
          >
            <label>
              {t("عنوان", "Title")}
              <input name="title" required maxLength={140} />
            </label>
            <label>
              {t("شرح کار", "Description")}
              <input name="description" required />
            </label>
            <label>
              {t("کارمند", "Assignee")}
              <select name="assignee" required>
                <option value=""></option>
                {options}
              </select>
            </label>
            {profile.is_manager || delegate ? (
              <label>
                {t("ناظر", "Reviewer")}
                <select required name="reviewer">
                  <option value=""></option>
                  {roster
                    .filter((user) => user.can_review)
                    .map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.username}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <input type="hidden" name="reviewer" value={profile.id} />
            )}
            <label>
              {t("مهلت", "Due")}
              <input type="datetime-local" name="due_at" required />
            </label>
            <button className="addAction">{t("واگذاری", "Assign")}</button>
          </form>
        </>
      )}
      <h3>{t("کارها", "Tasks")}</h3>
      {!tasks.length && t("کاری ثبت نشده است", "No assigned tasks.")}
      <Records t={t} rows={tasks} state={(r) => r.state} labels={actions}>
        {(task) => {
          const worker = profile.id === task.assignee;
          const reviewer =
            !worker &&
            (profile.is_manager ||
              ((profile.is_supervisor || reviewerGrant) &&
                profile.id === task.reviewer));
          const pending = task.state === "submitted";
          const open = task.state !== "approved";
          const url = "tasks/" + task.id + "/decision/";
          const notice = notices.find((n) => n.task === task.id);
          return (
            <article key={task.id} id={"task-" + task.id}>
              <h3>{task.title}</h3>
              <p>{task.description}</p>
              <p>
                <span
                  className={
                    "pill " +
                    ({ approved: "s1", submitted: "s2", returned: "s3" }[
                      task.state
                    ] || "")
                  }
                >
                  {actions[task.state]}
                </span>{" "}
                · {names.get(task.assignee) || "#" + task.assignee} ·{" "}
                {new Date(task.due_at).toLocaleString(t("fa-IR", "en-GB"))}
              </p>
              {open && notice && (
                <p>
                  {notice.kind === "escalation"
                    ? t("مهلت گذشته است", "Overdue")
                    : t("یادآوری مهلت", "Due reminder")}
                </p>
              )}
              <details>
                <summary>{t("سوابق کار", "History")}</summary>
                {task.history.map((event, i) => (
                  <p key={i}>
                    {actions[event.action] || event.action} ·{" "}
                    {names.get(event.actor) || "#" + event.actor} ·{" "}
                    {new Date(event.created_at).toLocaleString(
                      t("fa-IR", "en-GB"),
                    )}{" "}
                    · {event.note}
                  </p>
                ))}
              </details>
              {open && ((worker && !pending) || (reviewer && pending)) && (
                <form onSubmit={submit(url)}>
                  <label>
                    {t("اقدام", "Action")}
                    <select name="action">
                      {(worker ? ["submit"] : ["approve", "return"]).map(
                        (a) => (
                          <option key={a} value={a}>
                            {actions[a]}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    {t("گزارش یا دلیل", "Evidence or reason")}
                    <input name="note" maxLength="1000" />
                  </label>
                  <button>{t("ثبت", "Save")}</button>
                </form>
              )}
              {open && reviewer && (
                <form onSubmit={submit(url)}>
                  <input type="hidden" name="action" value="reassign" />
                  <label>
                    {t("مسئول جدید", "New assignee")}
                    <select name="assignee" required>
                      <option value=""></option>
                      {options}
                    </select>
                  </label>
                  <button>{actions.reassign}</button>
                </form>
              )}
            </article>
          );
        }}
      </Records>
    </>
  );
}

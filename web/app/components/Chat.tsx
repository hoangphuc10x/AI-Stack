'use client';

import { useEffect, useState } from 'react';

type Message = { role: 'user' | 'assistant'; content: string; model?: string };
type Conversation = { id: string; title: string };
type ModelInfo = {
  key: string;
  label: string;
  provider: string;
  inputPer1M: number;
  outputPer1M: number;
  available: boolean;
  configured: boolean;
};
type Summary = {
  locked: boolean;
  todaySpend: number;
  dailyLimit: number;
  ratio: number;
  action: 'lock' | 'switch';
  fallbackModelKey: string;
};

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [model, setModel] = useState('qwen-local');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadConversations() {
    const r = await fetch('/api/conversations');
    if (r.ok) setConversations(await r.json());
  }
  async function loadModels() {
    const r = await fetch('/api/models');
    if (r.ok) setModels(await r.json());
  }
  async function loadSummary() {
    const r = await fetch('/api/usage/summary');
    if (r.ok) setSummary(await r.json());
  }

  useEffect(() => {
    loadConversations();
    loadModels();
    loadSummary();
  }, []);

  async function openConversation(id: string) {
    const r = await fetch(`/api/conversations/${id}`);
    if (!r.ok) return;
    const data = await r.json();
    setConversationId(id);
    setNotice(null);
    setMessages(
      (data.messages ?? [])
        .filter((m: any) => m.role === 'user' || m.role === 'assistant')
        .map((m: any) => ({ role: m.role, content: m.content, model: m.model })),
    );
  }

  function newChat() {
    setConversationId(null);
    setMessages([]);
    setInput('');
    setNotice(null);
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setLoading(true);
    setNotice(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: next.map((m) => ({ role: m.role, content: m.content })),
          conversationId,
          model,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((m) => [
          ...m,
          { role: 'assistant', content: `⚠️ ${data.message ?? data.error ?? res.statusText}` },
        ]);
      } else {
        setMessages((m) => [
          ...m,
          { role: 'assistant', content: data.text, model: data.model },
        ]);
        if (data.switchedFrom) {
          const localLabel =
            models.find((m) => m.key === data.model)?.label ?? data.model;
          setNotice(
            `You have been switched to the "${localLabel}" model because the daily token limit has been reached.`,
          );
        }
        const isNew = !conversationId;
        if (data.conversationId) setConversationId(data.conversationId);
        if (isNew) loadConversations();
      }
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: `Connection error: ${String(e)}` },
      ]);
    } finally {
      setLoading(false);
      loadSummary();
    }
  }

  const locked = summary?.locked ?? false;
  // Budget exceeded and currently switching to the fallback model.
  const overSwitch =
    !!summary && summary.ratio >= 1 && summary.action === 'switch';
  const fallbackLabel =
    models.find((m) => m.key === summary?.fallbackModelKey)?.label ??
    summary?.fallbackModelKey ??
    '';

  return (
    <div className="layout">
      <aside className="sidebar">
        <button className="new-chat" onClick={newChat}>
          + New conversation
        </button>
        <div className="conv-list">
          {conversations.length === 0 && (
            <div className="conv-empty">No conversations yet</div>
          )}
          {conversations.map((c) => (
            <button
              key={c.id}
              className={`conv-item ${c.id === conversationId ? 'active' : ''}`}
              onClick={() => openConversation(c.id)}
              title={c.title}
            >
              {c.title || 'Conversation'}
            </button>
          ))}
        </div>
      </aside>

      <main className="container">
        <div className="chat-head">
          <h1>⚡ VinFast Assistant</h1>
        </div>

        {locked && (
          <div className="banner banner-danger">
            🔒 Chat locked: today's cost (${summary?.todaySpend.toFixed(4)})
            has reached the budget (${summary?.dailyLimit.toFixed(2)}). Increase the budget in
            the Dashboard tab.
          </div>
        )}
        {overSwitch && (
          <div className="banner banner-warn">
            ↪ Today's token limit has been reached (${summary?.todaySpend.toFixed(4)} /
            ${summary?.dailyLimit.toFixed(2)}) — all responses are being switched
            to the fallback model <b>{fallbackLabel}</b>.
          </div>
        )}
        {notice && !overSwitch && (
          <div className="banner banner-warn">↪ {notice}</div>
        )}

        <div className="messages">
          {messages.length === 0 && (
            <div className="msg assistant">
              Hello! I'm the VinFast virtual assistant. Which electric vehicle
              line would you like to learn about (VF 3, VF 5, VF 6, VF 7, VF 8, VF 9)?
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.content}
              {m.role === 'assistant' && m.model && (
                <span className="msg-model">{m.model}</span>
              )}
            </div>
          ))}
          {loading && <div className="msg assistant">Replying…</div>}
        </div>

        <div className="composer">
          <textarea
            className="composer-input"
            rows={3}
            value={input}
            placeholder={locked ? 'Chat is locked due to exceeding the budget…' : 'Type a message… (Enter to send, Shift+Enter for a new line)'}
            disabled={locked}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="composer-tools">
            <select
              className="model-select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {models.map((m) => (
                <option key={m.key} value={m.key} disabled={!m.available}>
                  {m.label}
                  {m.configured || m.provider === 'local' ? '' : ' (simulated)'}
                </option>
              ))}
            </select>
            <button className="send-btn" onClick={send} disabled={loading || locked}>
              Send
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

'use client';

import { useState } from 'react';
import Chat from './components/Chat';
import Dashboard from './components/Dashboard';

export default function Home() {
  const [tab, setTab] = useState<'chat' | 'dashboard'>('chat');

  return (
    <div className="app">
      <nav className="topnav">
        <span className="brand">VinFast AI</span>
        <button
          className={tab === 'chat' ? 'active' : ''}
          onClick={() => setTab('chat')}
        >
          💬 Chat
        </button>
        <button
          className={tab === 'dashboard' ? 'active' : ''}
          onClick={() => setTab('dashboard')}
        >
          📊 Dashboard
        </button>
      </nav>
      <div className="tab-body">
        {tab === 'chat' ? <Chat /> : <Dashboard />}
      </div>
    </div>
  );
}

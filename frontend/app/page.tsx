"use client";

import { useEffect, useCallback, useState } from 'react';
import axios from 'axios';
import ToolsGrid from '../components/ToolsGrid';
import PageContentRenderer from '../components/PageContentRenderer';
import ConverterWorkspace from '../components/ConverterWorkspace';
import { useAuth } from '../contexts/AuthContext';
import { getToolById } from '../constants/tools';
import '../styles/converter.css';
import { Zap, ShieldCheck, Lock, Download } from 'lucide-react';

interface HomeProps {
  initialToolId?: string;
}

export default function Home({ initialToolId }: HomeProps) {
  const { isAuthenticated } = useAuth();
  const [dbTitle, setDbTitle] = useState('');
  const [dbSubtitle, setDbSubtitle] = useState('');

  const tool = initialToolId ? getToolById(initialToolId) : undefined;

  useEffect(() => {
    setDbTitle('');
    setDbSubtitle('');

    if (!initialToolId) return;

    const loadContent = async () => {
      try {
        const res = await axios.get(`http://127.0.0.1:5000/api/pages/${initialToolId}`);
        if (res.data.title) {
          setDbTitle(res.data.title);
        }
        if (res.data.subtitle) {
          setDbSubtitle(res.data.subtitle);
        }
      } catch (err) {
        console.error('Failed to load page content from DB:', err);
      }
    };
    loadContent();
  }, [initialToolId]);

  // Compute fallbacks
  const defaultHeroTitle = tool ? tool.name : <>File Conversion,<br />Refined.</>;
  let defaultHeroSubtitle = "Convert or compress any file — images, audio, video, PDFs and documents. Fast, private, and built for focused workflows.";
  if (tool) {
    const isCompress = tool.id.includes('compress');
    if (isCompress) {
      defaultHeroSubtitle = `Compress ${tool.from?.toUpperCase() || ''} files online to reduce their file size for free.`;
    } else {
      if (tool.from && tool.to) {
        defaultHeroSubtitle = `Convert ${tool.from.toUpperCase()} to ${tool.to.toUpperCase()} online, fast and free.`;
      } else if (tool.to) {
        defaultHeroSubtitle = `Convert files to ${tool.to.toUpperCase()} online, fast and free.`;
      } else {
        defaultHeroSubtitle = `Convert and process ${tool.name.toLowerCase()} files online, fast and free.`;
      }
    }
  }

  const heroTitle = dbTitle || defaultHeroTitle;
  const heroSubtitle = dbSubtitle || defaultHeroSubtitle;

  useEffect(() => {
    if (dbTitle) {
      document.title = `${dbTitle} - PrismConvert`;
    } else if (tool) {
      document.title = `${tool.name} - PrismConvert`;
    } else {
      document.title = 'PrismConvert - File Converter';
    }
  }, [dbTitle, tool]);

  // Handle tool selection from URL params or custom events
  const handleToolSelection = useCallback((toolId: string) => {
    const tool = getToolById(toolId);
    if (!tool) return;
    // Dispatch event to ConverterWorkspace component if needed
    if (typeof window !== 'undefined') {
      const event = new CustomEvent('toolSelected', { detail: { toolId, tool } });
      window.dispatchEvent(event);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!initialToolId) return;
    handleToolSelection(initialToolId);
  }, [initialToolId, handleToolSelection]);

  // Backward compatibility for any in-page tool dispatches.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (e: Event) => {
      const tool = (e as CustomEvent).detail as { id?: string } | undefined;
      if (tool?.id) handleToolSelection(tool.id);
    };
    window.addEventListener('selectTool', handler as EventListener);
    return () => window.removeEventListener('selectTool', handler as EventListener);
  }, [handleToolSelection]);

  return (
    <main className="main-container">
      {/* ── Hero ── */}
      <div className="hero-section animate-fadeInUp stagger-1">
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          background: 'rgba(99,102,241,0.08)',
          color: 'var(--primary-color)',
          padding: '0.5rem 1rem',
          borderRadius: '2rem',
          fontSize: '0.85rem',
          fontWeight: 700,
          marginBottom: '1.5rem',
          border: '1px solid rgba(99,102,241,0.15)'
        }}>
          <Zap size={14} /> NEW: Prism Engine 2.0 is live!
        </div>
        <h1 className="hero-title">{heroTitle}</h1>
        <p className="hero-subtitle">
          {heroSubtitle}
        </p>
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '2rem',
          marginBottom: '4rem',
          opacity: 0.7
        }}>
          {[['ShieldCheck', 'SSL Encrypted'], ['Lock', 'Private Processing'], ['Download', '10k+ Files Daily']].map(([, label]) => (
            <div key={label} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.9rem'
            }}>
              {label === 'SSL Encrypted' && <ShieldCheck size={18} />}
              {label === 'Private Processing' && <Lock size={18} />}
              {label === '10k+ Files Daily' && <Download size={18} />}
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Converter Workspace Component */}
      <ConverterWorkspace initialToolId={initialToolId} />

      {/* Info Section */}
      <section className="tool-info-wrap" style={{ marginTop: '0', marginBottom: '3rem' }}>
        <div className="tool-info-card">
          <PageContentRenderer
            pageKey="home-page"
            fallbackTitle="Everything you need for fast file workflows"
            fallbackSubtitle="Upload once, convert or compress instantly, and keep your files organized."
            fallbackBody="From PDFs and images to audio and video, Prism Engine makes everyday file tasks simple, secure, and fast."
          />
          <div className="tool-feature-grid">
            <article className="tool-feature-item">
              <h3>Fast processing</h3>
              <p>Convert files in seconds without sacrificing clarity or reliability.</p>
            </article>
            <article className="tool-feature-item">
              <h3>Simple for everyone</h3>
              <p>Guest uploads and signed-in batch processing make the workflow flexible.</p>
            </article>
            <article className="tool-feature-item">
              <h3>Built for everyday work</h3>
              <p>Perfect for students, creators, and teams who need quick file results.</p>
            </article>
          </div>
        </div>
      </section>

      <ToolsGrid />
    </main>
  );
}
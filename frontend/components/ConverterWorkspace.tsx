"use client";

import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import axios from 'axios';
import { Upload, Download, X, Settings2, Loader2, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getFormatIcon, FORMAT_GROUPS_WITH_ICONS } from '../constants/formatIcons';
import { getToolById } from '../constants/tools';

const API = 'http://127.0.0.1:5000';

// Tools that are "compress" rather than "convert"
const COMPRESS_IDS = new Set([
  'png-compressor', 'jpg-compressor', 'mp4-compressor',
  'video-compressor', 'audio-compressor', 'pdf-compressor',
  'compress-pdf',
]);

interface ConverterWorkspaceProps {
  initialToolId?: string;
}

interface FilePreview {
  url: string;
  type: string;
}

export default function ConverterWorkspace({ initialToolId }: ConverterWorkspaceProps) {
  const { token, isAuthenticated } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [filePreviews, setFilePreviews] = useState<Record<string, FilePreview>>({});
  const [targetFormat, setTargetFormat] = useState('png');
  const [mode, setMode] = useState<'convert' | 'compress'>('convert');
  const [selectedCompressTool, setSelectedCompressTool] = useState<string>('all');
  const [quality, setQuality] = useState(75);
  const [compressionPreset, setCompressionPreset] = useState<'high' | 'balanced' | 'small' | 'custom'>('balanced');
  const [showSettings, setShowSettings] = useState(false);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'info' | 'success' | 'error' | 'processing'>('info');
  const [downloadLinks, setDownloadLinks] = useState<{ url: string; name: string }[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const authHeaders = useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } as const : {}),
    [token]
  );

  const MEMBER_BATCH_MAX = 15;

  // Compression format groups
  const COMPRESS_GROUPS = {
    Images: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tiff', 'tif', 'heic', 'jfif'],
    Audio: ['mp3', 'ogg', 'wav', 'flac', 'm4a'],
    Video: ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'webm'],
    Documents: ['pdf'],
  } as const;

  const COMPRESS_BY_TOOL: Record<string, string[]> = {
    'png-compressor': ['png'],
    'jpg-compressor': ['jpg', 'jpeg'],
    'mp4-compressor': ['mp4'],
    'video-compressor': [...COMPRESS_GROUPS.Video],
    'audio-compressor': [...COMPRESS_GROUPS.Audio],
    'pdf-compressor': ['pdf'],
    'compress-pdf': ['pdf'],
  };

  const allowedCompressExts =
    selectedCompressTool === 'all'
      ? [...COMPRESS_GROUPS.Images, ...COMPRESS_GROUPS.Audio, ...COMPRESS_GROUPS.Video, ...COMPRESS_GROUPS.Documents]
      : (COMPRESS_BY_TOOL[selectedCompressTool] ?? [...COMPRESS_GROUPS.Images, ...COMPRESS_GROUPS.Audio, ...COMPRESS_GROUPS.Video, ...COMPRESS_GROUPS.Documents]);

  // Handle tool selection from URL params
  useEffect(() => {
    if (!initialToolId) return;
    applyToolSelection(initialToolId);
  }, [initialToolId]);

  // Listen for tool selection events from parent
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (e: Event) => {
      const tool = (e as CustomEvent).detail as { id?: string } | undefined;
      if (tool?.id) applyToolSelection(tool.id);
    };
    window.addEventListener('toolSelected', handler as EventListener);
    return () => window.removeEventListener('toolSelected', handler as EventListener);
  }, []);

  const applyToolSelection = useCallback((toolId: string) => {
    const tool = getToolById(toolId);
    if (!tool) return;
    if (COMPRESS_IDS.has(tool.id)) {
      setMode('compress');
      setSelectedCompressTool(tool.id);
    } else {
      setMode('convert');
      setSelectedCompressTool('all');
      if (tool.to) setTargetFormat(tool.to);
    }
    setFiles([]);
    setStatus('');
    setDownloadLinks([]);
  }, []);

  // Generate file previews
  useEffect(() => {
    const previews: Record<string, FilePreview> = {};
    files.forEach(file => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const url = URL.createObjectURL(file);
      previews[file.name] = { url, type: ext };
    });
    setFilePreviews(previews);

    return () => {
      Object.values(previews).forEach(p => URL.revokeObjectURL(p.url));
    };
  }, [files]);

  const waitUntilJobDone = async (jobId: string | number) => {
    for (;;) {
      const { data } = await axios.get(`${API}/api/convert/status/${jobId}`, { headers: authHeaders });
      if (data.status === 'done') return;
      if (data.status === 'failed') throw new Error(data.error_message || 'Processing failed.');
      await new Promise(r => setTimeout(r, 1500));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const raw = Array.from(e.target.files);
    const maxFiles = isAuthenticated ? MEMBER_BATCH_MAX : 1;

    let chosen = raw;
    if (mode === 'compress') {
      const valid = chosen.filter(f => {
        const ext = f.name.split('.').pop()?.toLowerCase() || '';
        return allowedCompressExts.includes(ext);
      });
      if (valid.length < chosen.length) {
        setStatusType('error');
        setStatus('Some files were skipped — unsupported type for this compressor.');
      }
      chosen = valid.slice(0, maxFiles);
      if (!chosen.length) {
        setFiles([]);
        setDownloadLinks([]);
        e.target.value = '';
        return;
      }
    } else {
      chosen = chosen.slice(0, maxFiles);
    }

    setFiles(chosen);
    setStatus('');
    setDownloadLinks([]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files);
    let chosen = droppedFiles;
    if (mode === 'compress') {
      const valid = chosen.filter(f => {
        const ext = f.name.split('.').pop()?.toLowerCase() || '';
        return allowedCompressExts.includes(ext);
      });
      if (valid.length < chosen.length) {
        setStatusType('error');
        setStatus('Some files were skipped — unsupported type for this compressor.');
      }
      chosen = valid.slice(0, isAuthenticated ? MEMBER_BATCH_MAX : 1);
    } else {
      chosen = chosen.slice(0, isAuthenticated ? MEMBER_BATCH_MAX : 1);
    }
    setFiles(chosen);
    setStatus('');
    setDownloadLinks([]);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const removeFile = (idx: number) => {
    setFiles(prev => {
      const newFiles = prev.filter((_, i) => i !== idx);
      return newFiles;
    });
  };

  // Allowed conversion targets
  const allowedConversionTargets = (originalExt: string): Set<string> | null => {
    const IMAGE_RASTER_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tiff', 'tif', 'heic', 'jfif']);
    const AUDIO_EXTS = new Set(['mp3', 'ogg', 'wav', 'flac', 'm4a']);
    const VIDEO_EXTS = new Set(['mp4', 'mov', 'avi', 'mkv', 'wmv', 'webm']);
    const ALL_CONVERT_TARGETS = FORMAT_GROUPS_WITH_ICONS.flatMap(g => g.formats);

    const o = originalExt.toLowerCase();
    const out = new Set<string>();

    if (o === 'pdf') {
      IMAGE_RASTER_EXTS.forEach(e => out.add(e));
      out.add('docx');
      return out;
    }
    if (o === 'docx') {
      out.add('pdf');
      return out;
    }
    if (o === 'svg') {
      IMAGE_RASTER_EXTS.forEach(e => out.add(e));
      out.add('pdf');
      return out;
    }
    if (IMAGE_RASTER_EXTS.has(o)) {
      IMAGE_RASTER_EXTS.forEach(e => out.add(e));
      out.add('svg');
      out.add('pdf');
      out.add('docx');
      return out;
    }
    if (AUDIO_EXTS.has(o)) {
      AUDIO_EXTS.forEach(e => out.add(e));
      return out;
    }
    if (VIDEO_EXTS.has(o)) {
      VIDEO_EXTS.forEach(e => out.add(e));
      AUDIO_EXTS.forEach(e => out.add(e));
      return out;
    }
    return null;
  };

  const intersectTargetsForFiles = (fileList: File[]): Set<string> => {
    if (!fileList.length) return new Set();
    let result: Set<string> | null = null;
    fileList.forEach(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      const allowed = allowedConversionTargets(ext);
      const next = allowed === null ? new Set(FORMAT_GROUPS_WITH_ICONS.flatMap(g => g.formats)) : allowed;
      result = result === null ? new Set(next) : new Set(Array.from(result).filter(x => next.has(x)));
    });
    return result ?? new Set();
  };

  const convertFormatGroups = useMemo(() => {
    if (mode !== 'convert' || files.length === 0) return FORMAT_GROUPS_WITH_ICONS;
    const inter = intersectTargetsForFiles(files);
    if (inter.size === 0) return [];
    return FORMAT_GROUPS_WITH_ICONS.map(g => ({
      ...g,
      formats: g.formats.filter(f => inter.has(f)),
    })).filter(g => g.formats.length > 0);
  }, [mode, files]);

  useEffect(() => {
    if (mode !== 'convert' || files.length === 0) return;
    const flat = intersectTargetsForFiles(files);
    const opts = Array.from(flat);
    if (!opts.length) return;
    setTargetFormat(prev => (opts.includes(prev) ? prev : opts[0]));
  }, [mode, files]);

  const handleConvert = async () => {
    if (!files.length) return;
    const common = intersectTargetsForFiles(files);
    if (!common.size || !common.has(targetFormat)) {
      setStatusType('error');
      setStatus('Choose an output format that works for every selected file.');
      return;
    }
    try {
      setDownloadLinks([]);
      setStatusType('processing');
      const links: { url: string; name: string }[] = [];
      const n = files.length;
      for (let i = 0; i < n; i++) {
        setStatus(`Uploading file ${i + 1} of ${n}…`);
        const formData = new FormData();
        formData.append('file', files[i]);
        formData.append('target_format', targetFormat);
        const { data } = await axios.post(`${API}/api/convert/upload`, formData, { headers: authHeaders });
        setStatus(`Processing file ${i + 1} of ${n}…`);
        await axios.post(`${API}/api/convert/process/${data.job_id}`, {}, { headers: authHeaders });
        await waitUntilJobDone(data.job_id);
        links.push({ url: `${API}/api/convert/download/${data.job_id}`, name: files[i].name });
      }
      setDownloadLinks(links);
      setStatus(n > 1 ? `All ${n} files converted.` : 'Ready!');
      setStatusType('success');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? String((err.response?.data as { message?: string })?.message ?? '')
        : '';
      setStatus(msg || 'Conversion failed.');
      setStatusType('error');
    }
  };

  const handleCompress = async () => {
    if (!files.length) return;
    const invalid = files.filter(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      return !allowedCompressExts.includes(ext);
    });
    if (invalid.length) {
      setStatusType('error');
      setStatus('Every file must match this compressor\'s supported types.');
      return;
    }
    try {
      setDownloadLinks([]);
      setStatusType('processing');
      const links: { url: string; name: string }[] = [];
      const n = files.length;
      for (let i = 0; i < n; i++) {
        setStatus(`Uploading file ${i + 1} of ${n}…`);
        const formData = new FormData();
        formData.append('file', files[i]);
        formData.append('target_format', files[i].name.split('.').pop()!.toLowerCase());
        const { data } = await axios.post(`${API}/api/convert/upload`, formData, { headers: authHeaders });
        setStatus(`Compressing file ${i + 1} of ${n}…`);
        await axios.post(`${API}/api/convert/compress/${data.job_id}`, {
          quality,
          preset: compressionPreset,
          resize_percent: 100,
        }, { headers: authHeaders });
        await waitUntilJobDone(data.job_id);
        links.push({ url: `${API}/api/convert/download/${data.job_id}`, name: files[i].name });
      }
      setDownloadLinks(links);
      setStatus(n > 1 ? `All ${n} files compressed.` : 'Ready!');
      setStatusType('success');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? String((err.response?.data as { message?: string })?.message ?? '')
        : '';
      setStatus(msg || 'Compression failed.');
      setStatusType('error');
    }
  };

  const onAction = mode === 'compress' ? handleCompress : handleConvert;

  // Render file preview
  const renderFilePreview = (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const preview = filePreviews[file.name];

    if (preview && ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tiff', 'tif'].includes(ext)) {
      return (
        <img
          src={preview.url}
          alt={file.name}
          style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
        />
      );
    }

    // Default icon for non-image files
    const Icon = getFormatIcon(ext);
    return <Icon size={48} className="converter-file-icon" />;
  };

  return (
    <div className="converter-workspace">
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        multiple={isAuthenticated}
        accept={mode === 'compress' ? allowedCompressExts.map(e => `.${e}`).join(',') : undefined}
        onChange={handleFileChange}
      />

      {/* Mode Tabs */}
      <div className="converter-mode-tabs">
        {(['convert', 'compress'] as ('convert' | 'compress')[]).map(m => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setSelectedCompressTool('all');
              setFiles([]);
              setStatus('');
              setDownloadLinks([]);
            }}
            className={`converter-mode-tab ${mode === m ? 'converter-mode-tab--active' : ''}`}
          >
            {m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      {/* Upload Zone */}
      <div
        className={`converter-upload-zone ${isDragging ? 'converter-upload-zone--active' : ''} ${files.length > 0 ? 'converter-upload-zone--has-files' : ''}`}
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <div className="converter-upload-icon">
          <Upload size={48} />
        </div>
        <h3 className="converter-upload-title">
          {files.length > 0 ? `Replace files (${files.length} selected)` : 'Drop your files here'}
        </h3>
        <p className="converter-upload-desc">
          {mode === 'compress'
            ? `Supports: ${allowedCompressExts.map(e => `.${e.toUpperCase()}`).join(', ')}`
            : 'All file types supported. Batch processing for signed in users.'}
        </p>
        <button className="converter-upload-btn" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
          <Upload size={18} /> Choose Files
        </button>
      </div>

      {/* File Preview Grid */}
      {files.length > 0 && (
        <div className="converter-file-grid">
          {files.map((file, i) => (
            <div key={i} className="converter-file-card">
              <button
                className="converter-file-remove"
                onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                title="Remove file"
              >
                <X size={14} />
              </button>
              <div className="converter-file-preview">
                {renderFilePreview(file)}
              </div>
              <div className="converter-file-info">
                <p className="converter-file-name">{file.name}</p>
                <p className="converter-file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Format Selector (Convert mode) */}
      {mode === 'convert' && files.length > 0 && (
        <div className="converter-format-selector">
          <p className="converter-format-title">Select output format:</p>
          {convertFormatGroups.length === 0 ? (
            <p style={{ color: '#f87171', fontWeight: 600, fontSize: '0.85rem' }}>
              No compatible formats found for this selection
            </p>
          ) : (
            <div className="converter-format-grid">
              {convertFormatGroups.map(g =>
                g.formats.map(f => (
                  <button
                    key={f}
                    onClick={() => setTargetFormat(f)}
                    className={`converter-format-option ${targetFormat === f ? 'converter-format-option--selected' : ''}`}
                  >
                    {React.createElement(getFormatIcon(f), { size: 24, className: 'converter-format-icon' })}
                    <span>{f.toUpperCase()}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Compression Settings */}
      {mode === 'compress' && (
        <div className="converter-settings">
          <div className="converter-settings-header">
            <h3 className="converter-settings-title">Compression Settings</h3>
            <button
              className="converter-settings-toggle"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings2 size={16} /> {showSettings ? 'Hide' : 'Show'} Settings
            </button>
          </div>
          {showSettings && (
            <div className="converter-settings-content">
              <div className="converter-preset-buttons">
                {[
                  { key: 'high', label: 'High Quality', quality: 90 },
                  { key: 'balanced', label: 'Balanced', quality: 75 },
                  { key: 'small', label: 'Small Size', quality: 50 }
                ].map(preset => (
                  <button
                    key={preset.key}
                    onClick={() => {
                      setCompressionPreset(preset.key as any);
                      setQuality(preset.quality);
                    }}
                    className={`converter-preset-btn ${compressionPreset === preset.key ? 'converter-preset-btn--active' : ''}`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="converter-slider-group">
                <label className="converter-slider-label">
                  Quality: {quality}%
                </label>
                <input
                  type="range"
                  min={10}
                  max={95}
                  value={quality}
                  onChange={e => {
                    setQuality(Number(e.target.value));
                    setCompressionPreset('custom' as any);
                  }}
                  className="converter-slider"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Button */}
      {files.length > 0 && (
        <button
          onClick={onAction}
          disabled={statusType === 'processing'}
          className={`converter-action-btn ${statusType === 'processing' ? 'converter-action-btn--processing' : ''}`}
        >
          {statusType === 'processing' && <Loader2 size={20} className="animate-spin" />}
          {statusType === 'processing'
            ? 'Processing...'
            : mode === 'compress'
              ? files.length > 1 ? `Compress all (${files.length})` : 'Compress Now'
              : files.length > 1 ? `Convert all (${files.length})` : 'Convert Now'}
        </button>
      )}

      {/* Status Banner */}
      {status && (
        <div className={`converter-status converter-status--${statusType}`}>
          {statusType === 'processing' && <Loader2 size={16} className="animate-spin" />}
          {statusType === 'success' && <CheckCircle2 size={16} />}
          {statusType === 'error' && <AlertCircle size={16} />}
          {statusType === 'info' && <ShieldCheck size={16} />}
          <span>{status}</span>
        </div>
      )}

      {/* Download Links */}
      {downloadLinks.length > 0 && (
        <div className="converter-downloads">
          {downloadLinks.map((link, i) => (
            <div key={i} className="converter-download-item">
              <div className="converter-download-info">
                <p className="converter-download-name">{link.name}</p>
                <p className="converter-download-size">Ready for download</p>
              </div>
              <a href={link.url} download className="converter-download-btn">
                <Download size={16} /> Download
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Info Section */}
      <div className="converter-info">
        <h2 className="converter-info-title">How to {mode === 'compress' ? 'Compress' : 'Convert'} Files</h2>
        <ol className="converter-info-steps">
          <li className="converter-info-step">
            <span className="converter-info-step-number">1</span>
            <span className="converter-info-step-text">Upload your {mode === 'compress' ? 'file to compress' : 'file to convert'}</span>
          </li>
          <li className="converter-info-step">
            <span className="converter-info-step-number">2</span>
            <span className="converter-info-step-text">{mode === 'compress' ? 'Adjust compression settings if needed' : 'Choose output format'}</span>
          </li>
          <li className="converter-info-step">
            <span className="converter-info-step-number">3</span>
            <span className="converter-info-step-text">Click {mode === 'compress' ? 'Compress Now' : 'Convert Now'}</span>
          </li>
          <li className="converter-info-step">
            <span className="converter-info-step-number">4</span>
            <span className="converter-info-step-text">Download your processed file</span>
          </li>
        </ol>
      </div>
    </div>
  );
}
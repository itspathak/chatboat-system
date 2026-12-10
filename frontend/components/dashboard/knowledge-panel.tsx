'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { Download, FileText, Globe2, RefreshCw, RotateCcw, Trash2, UploadCloud } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { ProgressBar } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { formatDate, formatNumber } from '@/lib/format';
import type { CrawlJob, KnowledgeSource } from '@/types';

export function KnowledgePanel({ chatbotId }: { chatbotId: string }) {
  const toast = useToast();
  const sources = useApi<KnowledgeSource[]>(`/knowledge/chatbots/${chatbotId}/sources`);
  const jobs = useApi<CrawlJob[]>(`/knowledge/crawler/jobs${buildQuery({ chatbotId })}`);
  const [manual, setManual] = useState({ name: '', content: '', type: 'MANUAL' });
  const [file, setFile] = useState<File | null>(null);
  const [crawl, setCrawl] = useState({ url: '', maxPages: '50', maxDepth: '3', pageUrls: '' });
  const [busy, setBusy] = useState<'manual' | 'upload' | 'crawl' | 'reindex' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeSource | null>(null);
  const [deleting, setDeleting] = useState(false);

  const hasActiveJobs = (jobs.data ?? []).some((job) => job.status === 'queued' || job.status === 'running');
  useEffect(() => {
    if (!hasActiveJobs) return;
    const interval = window.setInterval(() => { void jobs.refetch(); }, 3000);
    return () => window.clearInterval(interval);
  }, [hasActiveJobs, jobs.refetch]);

  const refreshAll = () => {
    void sources.refetch();
    void jobs.refetch();
  };

  const addManual = async () => {
    setBusy('manual');
    try {
      await api.post(`/knowledge/chatbots/${chatbotId}/sources`, {
        name: manual.name,
        content: manual.content,
        type: manual.type,
      });
      toast.success('Knowledge source queued for indexing');
      setManual({ name: '', content: '', type: manual.type });
      void sources.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const uploadFile = async () => {
    if (!file) return;
    setBusy('upload');
    try {
      const body = new FormData();
      body.append('chatbotId', chatbotId);
      body.append('file', file);
      await api.post(`/knowledge/documents/upload`, body);
      toast.success('Document uploaded and queued for indexing');
      setFile(null);
      const input = document.getElementById('knowledge-file') as HTMLInputElement | null;
      if (input) input.value = '';
      void sources.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const startCrawl = async () => {
    setBusy('crawl');
    try {
      await api.post('/knowledge/crawler/start', {
        chatbotId,
        url: crawl.url,
        maxPages: Number(crawl.maxPages),
        maxDepth: Number(crawl.maxDepth),
        ...(crawl.pageUrls.trim()
          ? { pageUrls: crawl.pageUrls.split('\n').map((item) => item.trim()).filter(Boolean) }
          : {}),
      });
      toast.success('Crawl started');
      setCrawl({ url: '', maxPages: '50', maxDepth: '3', pageUrls: '' });
      void jobs.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const reindex = async () => {
    setBusy('reindex');
    try {
      const result = await api.post<{ queued: number }>(`/knowledge/chatbots/${chatbotId}/reindex`, {});
      toast.success(`${result.queued} source(s) queued for reindexing`);
      void sources.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const retrySource = async (source: KnowledgeSource) => {
    try {
      await api.post(`/knowledge/sources/${source.id}/retry`, {});
      toast.success('Source queued again');
      void sources.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    }
  };

  const downloadSource = async (source: KnowledgeSource) => {
    try {
      const { blob, filename } = await api.download(`/knowledge/sources/${source.id}/download`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      toast.error(errorMessage(caught));
    }
  };

  const deleteSource = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/knowledge/sources/${deleteTarget.id}`);
      toast.success('Source deleted');
      setDeleteTarget(null);
      void sources.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const retryJob = async (job: CrawlJob) => {
    try {
      await api.post(`/knowledge/crawler/jobs/${job.id}/retry`, {});
      toast.success('Crawl job queued again');
      void jobs.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    }
  };

  const sourceColumns: Array<Column<KnowledgeSource>> = [
    { key: 'name', label: 'Source', render: (source) => (
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-slate-400" />
        <div>
          <p className="font-medium text-slate-800 dark:text-slate-100">{source.name}</p>
          <p className="text-xs text-slate-400">{source.type}{source.sourceUrl ? ` · ${source.sourceUrl}` : ''}</p>
        </div>
      </div>
    ) },
    { key: 'status', label: 'Status', render: (source) => <Badge tone={toneForStatus(source.status)}>{source.status}</Badge> },
    { key: 'chunks', label: 'Chunks', render: (source) => formatNumber(source.chunkCount) },
    { key: 'createdAt', label: 'Added', render: (source) => formatDate(source.createdAt) },
    { key: 'error', label: 'Details', render: (source) => source.errorMessage ? <span className="text-red-600 dark:text-red-400">{source.errorMessage}</span> : '—' },
    { key: 'actions', label: 'Actions', render: (source) => (
      <div className="flex flex-wrap gap-2">
        {source.status === 'failed' ? <Button variant="ghost" size="sm" onClick={() => void retrySource(source)} icon={<RotateCcw className="h-4 w-4" />}>Retry</Button> : null}
        {source.type === 'DOCUMENT' ? <Button variant="ghost" size="sm" onClick={() => void downloadSource(source)} icon={<Download className="h-4 w-4" />}>Download</Button> : null}
        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(source)} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
      </div>
    ) },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Knowledge sources</CardTitle>
              <CardDescription>Manual answers, uploaded documents and crawled pages used by this bot.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={refreshAll} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
              <Button variant="outline" size="sm" onClick={() => void reindex()} loading={busy === 'reindex'}>Reindex all</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {sources.error ? <Alert tone="error" title="Could not load sources">{sources.error}</Alert> : null}
          {sources.loading ? <Spinner label="Loading knowledge sources…" /> : (
            <DataTable columns={sourceColumns} rows={sources.data ?? []} keyOf={(source) => source.id} empty="No knowledge sources yet." />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add manual answer</CardTitle>
            <CardDescription>Write a short answer or FAQ entry directly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Name" required minLength={2} value={manual.name} onChange={(event) => setManual({ ...manual, name: event.target.value })} />
              <Select label="Type" value={manual.type} onChange={(event) => setManual({ ...manual, type: event.target.value })}>
                <option value="MANUAL">Manual text</option>
                <option value="FAQ">FAQ</option>
              </Select>
            </div>
            <Textarea label="Content" rows={6} required minLength={10} value={manual.content} onChange={(event) => setManual({ ...manual, content: event.target.value })} />
            <Button onClick={() => void addManual()} loading={busy === 'manual'}>Add source</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upload document</CardTitle>
            <CardDescription>PDF, TXT, DOCX or CSV up to 10 MB.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              id="knowledge-file"
              label="File"
              type="file"
              accept=".pdf,.txt,.docx,.csv,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/csv"
              onChange={(event: ChangeEvent<HTMLInputElement>) => setFile(event.target.files?.[0] ?? null)}
            />
            {file ? <p className="text-sm text-slate-500 dark:text-slate-400">Selected: {file.name} ({formatNumber(file.size)} bytes)</p> : null}
            <Button onClick={() => void uploadFile()} loading={busy === 'upload'} disabled={!file} icon={<UploadCloud className="h-4 w-4" />}>Upload and index</Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Website crawler</CardTitle>
          <CardDescription>Index public pages from a website URL.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {jobs.error ? <Alert tone="error" title="Could not load crawl jobs">{jobs.error}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Starting URL" required type="url" value={crawl.url} onChange={(event) => setCrawl({ ...crawl, url: event.target.value })} placeholder="https://example.com" />
            <Input label="Max pages" type="number" min={1} max={200} value={crawl.maxPages} onChange={(event) => setCrawl({ ...crawl, maxPages: event.target.value })} />
            <Input label="Max depth" type="number" min={0} max={6} value={crawl.maxDepth} onChange={(event) => setCrawl({ ...crawl, maxDepth: event.target.value })} />
          </div>
          <Textarea label="Specific pages (optional)" rows={3} value={crawl.pageUrls} onChange={(event) => setCrawl({ ...crawl, pageUrls: event.target.value })} hint="One full URL per line." />
          <Button onClick={() => void startCrawl()} loading={busy === 'crawl'} icon={<Globe2 className="h-4 w-4" />}>Start crawl</Button>

          <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Crawl jobs</h4>
            {jobs.data?.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">No crawl jobs yet.</p> : null}
            {(jobs.data ?? []).map((job) => {
              const progress = job.maxPages > 0 ? Math.min(100, Math.round((job.pagesCrawled / job.maxPages) * 100)) : 0;
              return (
                <div key={job.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{job.baseUrl}</p>
                      <p className="text-xs text-slate-400">{formatDate(job.createdAt, true)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={toneForStatus(job.status)}>{job.status}</Badge>
                      {job.status === 'failed' ? <Button variant="ghost" size="sm" onClick={() => void retryJob(job)} icon={<RotateCcw className="h-4 w-4" />}>Retry</Button> : null}
                    </div>
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={progress} />
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatNumber(job.pagesCrawled)} / {formatNumber(job.maxPages)} pages · {formatNumber(job.pagesFailed)} failed
                    </p>
                  </div>
                  {job.error ? <p className="mt-2 text-xs text-red-600 dark:text-red-400">{job.error}</p> : null}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete knowledge source?"
        description={`${deleteTarget?.name ?? 'This source'} and its indexed chunks will be removed.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void deleteSource()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

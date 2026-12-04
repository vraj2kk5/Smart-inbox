import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Download,
  Edit,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  LOCATION_TIMEZONES,
  formatBusinessHoursForTimezone,
  formatCurrentTimeInTimezone,
} from '@/shared/utils/timezoneHours';
import { knowledgeBaseApi } from '@/services/api/knowledgeBaseApi';
import { smartReplyApi } from '@/services/api/smartReplyApi';
import { queryKeys } from '@/services/api/queryClient';
import {
  knowledgeBaseEntrySchema,
  knowledgeBaseProfileSchema,
  type KnowledgeBaseEntryFormValues,
  type KnowledgeBaseProfileFormValues,
} from '@/schemas/smartInbox';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Label } from '@/shared/ui/label';
import { Switch } from '@/shared/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type {
  KnowledgeBaseCategory,
  KnowledgeBaseEntry,
  SmartReplyTone,
} from '@/types/smartInbox';

export function KnowledgeBasePage() {
  const { t } = useTranslation('smartInbox');
  const qc = useQueryClient();
  const importInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<KnowledgeBaseCategory | 'all'>('all');
  const [editingEntry, setEditingEntry] = useState<KnowledgeBaseEntry | null>(null);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeBaseEntry | null>(null);
  const [testQueryResult, setTestQueryResult] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: queryKeys.knowledgeBase,
    queryFn: () => knowledgeBaseApi.getAll(),
  });

  const profileForm = useForm<KnowledgeBaseProfileFormValues>({
    resolver: zodResolver(knowledgeBaseProfileSchema),
    defaultValues: {
      businessName: '',
      description: '',
      preferredTone: 'friendly',
      contactEmail: '',
      websiteUrl: '',
      businessHours: '',
      timezone: 'UTC',
    },
  });

  useEffect(() => {
    if (data?.profile) {
      profileForm.reset(data.profile);
    }
  }, [data?.profile, profileForm]);

  const entryForm = useForm<KnowledgeBaseEntryFormValues>({
    resolver: zodResolver(knowledgeBaseEntrySchema),
    defaultValues: {
      category: 'faq',
      title: '',
      content: '',
      keywords: [],
      usedInAiReplies: true,
    },
  });
  const [keywordsText, setKeywordsText] = useState('');

  const saveProfile = useMutation({
    mutationFn: knowledgeBaseApi.updateProfile,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.knowledgeBase });
      toast.success('Business profile saved');
    },
  });

  const saveEntry = useMutation({
    mutationFn: (vals: KnowledgeBaseEntryFormValues) =>
      editingEntry
        ? knowledgeBaseApi.updateEntry(editingEntry.id, vals)
        : knowledgeBaseApi.createEntry(vals),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.knowledgeBase });
      setIsEntryModalOpen(false);
      setEditingEntry(null);
      toast.success('Knowledge entry saved');
    },
  });

  const toggleUsed = useMutation({
    mutationFn: ({ id, usedInAiReplies }: { id: string; usedInAiReplies: boolean }) =>
      knowledgeBaseApi.updateEntry(id, { usedInAiReplies }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.knowledgeBase });
    },
  });

  const deleteEntry = useMutation({
    mutationFn: (id: string) => knowledgeBaseApi.deleteEntry(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.knowledgeBase });
      setDeleteTarget(null);
      toast.success('Knowledge entry deleted');
    },
  });

  const testAiMutation = useMutation({
    mutationFn: () =>
      smartReplyApi.generate('conv-1', {
        tone: data?.profile.preferredTone ?? 'friendly',
        language: 'en',
        knowledgeBaseEnabled: true,
      }),
    onSuccess: (res) => {
      setTestQueryResult(res.suggestions[0]?.text ?? 'No suggestion generated');
    },
  });

  const filteredEntries = useMemo(() => {
    const entries = data?.entries ?? [];
    return entries.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.keywords.some((k) => k.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [categoryFilter, data?.entries, search]);

  const openCreateModal = () => {
    setEditingEntry(null);
    entryForm.reset({
      category: 'faq',
      title: '',
      content: '',
      keywords: [],
      usedInAiReplies: true,
    });
    setKeywordsText('');
    setIsEntryModalOpen(true);
  };

  const openEditModal = (entry: KnowledgeBaseEntry) => {
    setEditingEntry(entry);
    entryForm.reset({
      category: entry.category,
      title: entry.title,
      content: entry.content,
      keywords: entry.keywords,
      usedInAiReplies: entry.usedInAiReplies,
    });
    setKeywordsText(entry.keywords.join(', '));
    setIsEntryModalOpen(true);
  };

  const handleExportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'knowledge-base-export.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported knowledge base JSON');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { entries?: KnowledgeBaseEntry[] };
      if (!Array.isArray(parsed.entries)) throw new Error('Invalid JSON structure');
      for (const entry of parsed.entries.slice(0, 10)) {
        await knowledgeBaseApi.createEntry({
          category: entry.category ?? 'custom',
          title: entry.title ?? 'Imported entry',
          content: entry.content ?? '',
          keywords: Array.isArray(entry.keywords) ? entry.keywords : [],
          usedInAiReplies: entry.usedInAiReplies ?? true,
        });
      }
      void qc.invalidateQueries({ queryKey: queryKeys.knowledgeBase });
      toast.success('Imported knowledge entries (client-side mock)');
    } catch {
      toast.error('Failed to parse knowledge base JSON file');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t('knowledgeBase.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('knowledgeBase.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => void handleImportJson(e)}
          />
          <Button variant="outline" size="sm" onClick={() => importInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            {t('knowledgeBase.importJson')}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" />
            {t('knowledgeBase.exportJson')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => testAiMutation.mutate()}
            disabled={testAiMutation.isPending}
          >
            <Sparkles className="h-3.5 w-3.5 text-sky-500" />
            {t('knowledgeBase.testAi')}
          </Button>
        </div>
      </div>

      {testQueryResult && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs space-y-1">
          <div className="font-semibold">Simulated AI Preview (using Knowledge Base):</div>
          <p>{testQueryResult}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* Business Profile */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Business Profile</CardTitle>
            <CardDescription>
              Brand voice and contact details referenced by AI suggestions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={profileForm.handleSubmit((vals) => saveProfile.mutate(vals))}
              className="space-y-3"
            >
              <div className="space-y-1">
                <Label htmlFor="kb-biz-name">Business Name</Label>
                <Input id="kb-biz-name" {...profileForm.register('businessName')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="kb-biz-desc">Description</Label>
                <Textarea id="kb-biz-desc" {...profileForm.register('description')} />
              </div>
              <div className="space-y-1">
                <Label>Preferred Tone</Label>
                <Select
                  value={profileForm.watch('preferredTone')}
                  onValueChange={(v) => profileForm.setValue('preferredTone', v as SmartReplyTone, { shouldDirty: true })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="friendly">Friendly</SelectItem>
                    <SelectItem value="formal">Formal</SelectItem>
                    <SelectItem value="conversational">Conversational</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="kb-hours">Business Hours</Label>
                <Input id="kb-hours" {...profileForm.register('businessHours')} />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Location / Timezone</Label>
                  <button
                    type="button"
                    onClick={() => {
                      const detected =
                        Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
                      profileForm.setValue('timezone', detected, { shouldDirty: true });
                      profileForm.setValue(
                        'businessHours',
                        formatBusinessHoursForTimezone(detected),
                        { shouldDirty: true },
                      );
                      toast.info(`Updated timing for ${detected}`);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                  >
                    <MapPin className="h-3 w-3" />
                    Auto-detect location
                  </button>
                </div>
                <Select
                  value={profileForm.watch('timezone')}
                  onValueChange={(tz) => {
                    profileForm.setValue('timezone', tz, { shouldDirty: true });
                    profileForm.setValue('businessHours', formatBusinessHoursForTimezone(tz), {
                      shouldDirty: true,
                    });
                  }}
                >
                  <SelectTrigger data-testid="kb-timezone-select">
                    <SelectValue placeholder="Select location..." />
                  </SelectTrigger>
                  <SelectContent>
                    {!LOCATION_TIMEZONES.some(
                      (opt) => opt.value === profileForm.watch('timezone'),
                    ) &&
                      profileForm.watch('timezone') && (
                        <SelectItem value={profileForm.watch('timezone')}>
                          {profileForm.watch('timezone')}
                        </SelectItem>
                      )}
                    {LOCATION_TIMEZONES.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Local time now: {formatCurrentTimeInTimezone(profileForm.watch('timezone'))}
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={saveProfile.isPending}>
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Entries List */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-1 items-center gap-2 min-w-[220px]">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search FAQs, pricing, policies..."
                  className="pl-8"
                />
              </div>
              <Select
                value={categoryFilter}
                onValueChange={(v) => setCategoryFilter(v as KnowledgeBaseCategory | 'all')}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="products">Products</SelectItem>
                  <SelectItem value="pricing">Pricing</SelectItem>
                  <SelectItem value="faq">FAQ</SelectItem>
                  <SelectItem value="policies">Policies</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Add Entry
            </Button>
          </div>

          <div className="space-y-3">
            {filteredEntries.map((entry) => (
              <Card key={entry.id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{entry.title}</span>
                        <Badge variant="outline" className="capitalize text-[10px]">
                          {entry.category}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                        {entry.content}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>AI</span>
                        <Switch
                          checked={entry.usedInAiReplies}
                          onCheckedChange={(c) =>
                            toggleUsed.mutate({ id: entry.id, usedInAiReplies: c })
                          }
                          aria-label={`Use ${entry.title} in AI replies`}
                        />
                      </label>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditModal(entry)}
                        aria-label={`Edit ${entry.title}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setDeleteTarget(entry)}
                        aria-label={`Delete ${entry.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {entry.keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {entry.keywords.map((k) => (
                        <Badge key={k} variant="secondary" className="text-[10px]">
                          {k}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Create / Edit Entry Modal */}
      <Dialog open={isEntryModalOpen} onOpenChange={setIsEntryModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingEntry ? 'Edit Knowledge Entry' : 'New Knowledge Entry'}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={entryForm.handleSubmit((vals) =>
              saveEntry.mutate({
                ...vals,
                keywords: keywordsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              }),
            )}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Category</Label>
              <Select
                value={entryForm.watch('category')}
                onValueChange={(v) => entryForm.setValue('category', v as KnowledgeBaseCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="products">Products</SelectItem>
                  <SelectItem value="pricing">Pricing</SelectItem>
                  <SelectItem value="faq">FAQ</SelectItem>
                  <SelectItem value="policies">Policies</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Title</Label>
              <Input {...entryForm.register('title')} />
            </div>
            <div className="space-y-1">
              <Label>Content</Label>
              <Textarea {...entryForm.register('content')} className="min-h-[100px]" />
            </div>
            <div className="space-y-1">
              <Label>Keywords (comma-separated)</Label>
              <Input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="price, shipping, return"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEntryModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit">{t('common.save')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete "{deleteTarget?.title}"?</DialogTitle>
            <DialogDescription>
              This removes the entry from the Knowledge Base and future AI suggestions.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteTarget && deleteEntry.mutate(deleteTarget.id)}
            >
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { FolderKanban, LoaderCircle, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ItemOrderButtons } from '../fields/item-order-buttons';
import { EditableText } from '../fields/editable-text';
import { EditableDate } from '../fields/editable-date';
import { EditableRichText } from '../fields/editable-rich-text';
import { EditableList } from '../fields/editable-list';
import { FieldWrapper } from '../fields/field-wrapper';
import { LogoPicker } from '../fields/logo-picker';
import { generateId } from '@/lib/utils';
import { mergeEditorProjectItem, projectToResumeEditorItem } from '@/lib/project-link';
import type { ProjectView as ProjectLibraryItem } from '@/components/app/types';
import type { ResumeSection, ProjectsContent, ProjectItem } from '@/types/resume';

interface Props {
  section: ResumeSection;
  onUpdate: (content: Partial<ProjectsContent>) => void;
}

export function ProjectsSection({ section, onUpdate }: Props) {
  const t = useTranslations('editor.fields');
  const content = section.content as ProjectsContent;
  const items = content.items || [];
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [libraryProjects, setLibraryProjects] = useState<ProjectLibraryItem[]>([]);
  const [importError, setImportError] = useState('');

  const addItem = () => {
    const newItem: ProjectItem = {
      id: generateId(),
      name: '',
      description: '',
      technologies: [],
      highlights: [],
    };
    onUpdate({ items: [...items, newItem] } as any);
  };

  const updateItem = (index: number, data: Partial<ProjectItem>) => {
    const updated = items.map((item, i) => (i === index ? { ...item, ...data } : item));
    onUpdate({ items: updated } as any);
  };

  const removeItem = (index: number) => {
    onUpdate({ items: items.filter((_, i) => i !== index) } as any);
  };

  const togglePicker = async () => {
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    setPickerOpen(true);
    setImportError('');
    setLoadingProjects(true);
    try {
      const response = await fetch('/api/projects/list');
      if (!response.ok) throw new Error('加载项目信息库失败');
      const data = (await response.json()) as { items: ProjectLibraryItem[] };
      setLibraryProjects(data.items);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '加载项目信息库失败');
    } finally {
      setLoadingProjects(false);
    }
  };

  const importProject = (project: ProjectLibraryItem) => {
    const entry = projectToResumeEditorItem(project, { id: generateId('project') });
    const { items: nextItems } = mergeEditorProjectItem(items, entry);
    onUpdate({ items: nextItems } as any);
    setPickerOpen(false);
  };

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={item.id || `proj-${index}`}>
          {index > 0 && <Separator className="mb-4" />}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">#{index + 1}</span>
              <div className="flex shrink-0 items-center gap-1">
                <ItemOrderButtons label={section.title} items={items} index={index} onChange={(items) => onUpdate({ items })} />
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 cursor-pointer p-1 text-zinc-400 hover:text-red-500"
                  aria-label={`删除项目经历第${index + 1}项`}
                  title={`删除项目经历第${index + 1}项`}
                  onClick={() => removeItem(index)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <FieldWrapper>
              <EditableText label={t('projectName')} value={item.name} onChange={(v) => updateItem(index, { name: v })} />
              <EditableText label={t('website')} value={item.url || ''} onChange={(v) => updateItem(index, { url: v })} />
            </FieldWrapper>
            <LogoPicker label={t('logo')} value={item.logo} onChange={(v) => updateItem(index, { logo: v })} />
            <FieldWrapper>
              <EditableDate label={t('startDate')} value={item.startDate || ''} onChange={(v) => updateItem(index, { startDate: v })} />
              <EditableDate label={t('endDate')} value={item.endDate || ''} onChange={(v) => updateItem(index, { endDate: v })} />
            </FieldWrapper>
            <EditableRichText label={t('description')} value={item.description} onChange={(v) => updateItem(index, { description: v })} />
            <EditableList label={t('technologies')} items={item.technologies} onChange={(v) => updateItem(index, { technologies: v })} />
            <EditableList label={t('highlights')} items={item.highlights} onChange={(v) => updateItem(index, { highlights: v })} />
          </div>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={addItem} className="w-full cursor-pointer gap-1">
        <Plus className="h-3.5 w-3.5" />
        {t('addItem')}
      </Button>
      {pickerOpen ? (
        <div className="rounded-lg border border-line bg-surface-low/40 p-2.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">选择要导入的项目（同名项目会被更新）</span>
            <button
              type="button"
              aria-label="关闭项目选择"
              onClick={() => setPickerOpen(false)}
              className="cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {loadingProjects ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              正在加载项目信息库…
            </p>
          ) : null}
          {importError ? <p className="text-xs text-destructive">{importError}</p> : null}
          {!loadingProjects && !importError && !libraryProjects.length ? (
            <p className="text-xs text-muted-foreground">项目信息库还没有项目，请先到「项目信息库」上传或新增。</p>
          ) : null}
          {libraryProjects.length ? (
            <ul className="space-y-1.5">
              {libraryProjects.map((project) => (
                <li
                  key={project.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-line bg-background px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{project.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {[project.company, project.role, project.period].filter(Boolean).join(' · ') || '未填写角色 / 时间'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 cursor-pointer px-2 text-xs"
                    onClick={() => importProject(project)}
                  >
                    导入
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        onClick={() => void togglePicker()}
        disabled={loadingProjects}
        className="w-full cursor-pointer gap-1"
      >
        <FolderKanban className="h-3.5 w-3.5" />
        从项目信息库导入
      </Button>
    </div>
  );
}

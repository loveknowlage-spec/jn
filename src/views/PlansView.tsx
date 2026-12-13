import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  Pencil,
  Plus,
  Rocket,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { Plan, PlanLink, PRIORITIES, Priority } from '../types/workspace';
import { EmptyState, PriorityLabel } from '../components/StatusIndicators';
import {
  addDaysToDateString,
  formatShortDate,
  generateId,
  toDateInputValue,
} from '../utils/time';

interface PlanFormState {
  id?: string;
  title: string;
  description: string;
  expectedStartDate: string;
  expectedCompletionDate: string;
  priority: Priority;
  category: string;
  resourcesText: string;
  estimatedBudget: string;
  budgetCurrency: string;
  notes: string;
  referenceLinks: PlanLink[];
}

const emptyPlanForm = (): PlanFormState => ({
  title: '',
  description: '',
  expectedStartDate: addDaysToDateString(toDateInputValue(), 7),
  expectedCompletionDate: addDaysToDateString(toDateInputValue(), 37),
  priority: 'Medium',
  category: 'Initiative',
  resourcesText: '',
  estimatedBudget: '',
  budgetCurrency: 'USD',
  notes: '',
  referenceLinks: [],
});

export const PlansView: React.FC = () => {
  const {
    data,
    addPlan,
    updatePlan,
    deletePlan,
    convertPlanToProject,
    openProjectWorkspace,
  } = useWorkspace();

  const [filter, setFilter] = useState<'active' | 'converted' | 'all'>('active');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<PlanFormState>(emptyPlanForm);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const filteredPlans = useMemo(() => {
    return data.plans.filter((p) => {
      if (filter === 'active') return !p.convertedProjectId;
      if (filter === 'converted') return Boolean(p.convertedProjectId);
      return true;
    });
  }, [data.plans, filter]);

  const openEdit = (plan: Plan) => {
    setForm({
      id: plan.id,
      title: plan.title,
      description: plan.description,
      expectedStartDate: plan.expectedStartDate,
      expectedCompletionDate: plan.expectedCompletionDate,
      priority: plan.priority,
      category: plan.category,
      resourcesText: plan.requiredResources.join('\n'),
      estimatedBudget: plan.estimatedBudget ? String(plan.estimatedBudget) : '',
      budgetCurrency: plan.budgetCurrency || 'USD',
      notes: plan.notes,
      referenceLinks: plan.referenceLinks || [],
    });
    setModalOpen(true);
  };

  const handleAddLink = () => {
    if (!newLinkUrl.trim()) return;
    const normalized = newLinkUrl.startsWith('http')
      ? newLinkUrl.trim()
      : `https://${newLinkUrl.trim()}`;
    setForm((prev) => ({
      ...prev,
      referenceLinks: [
        ...prev.referenceLinks,
        {
          id: generateId('lnk'),
          title: newLinkTitle.trim() || normalized,
          url: normalized,
        },
      ],
    }));
    setNewLinkTitle('');
    setNewLinkUrl('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      expectedStartDate: form.expectedStartDate,
      expectedCompletionDate: form.expectedCompletionDate,
      priority: form.priority,
      category: form.category.trim() || 'General',
      requiredResources: form.resourcesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean),
      estimatedBudget: form.estimatedBudget ? Number(form.estimatedBudget) : undefined,
      budgetCurrency: form.budgetCurrency || 'USD',
      notes: form.notes.trim(),
      referenceLinks: form.referenceLinks,
    };

    if (form.id) {
      updatePlan(form.id, payload);
    } else {
      addPlan(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            Plans &amp; Upcoming Ideas
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Stage future projects with resources, budgets, and timelines — launch into active projects in one click
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm(emptyPlanForm());
            setModalOpen(true);
          }}
          className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" /> New Plan
        </button>
      </div>

      {/* Filter Segmented Bar */}
      <div className="inline-flex items-center p-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-[#09090b]">
        {(
          [
            { id: 'active', label: `Upcoming (${data.plans.filter((p) => !p.convertedProjectId).length})` },
            { id: 'converted', label: `Launched (${data.plans.filter((p) => p.convertedProjectId).length})` },
            { id: 'all', label: `All (${data.plans.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredPlans.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-5 h-5" />}
          title="No plans in this list yet"
          description="Outline upcoming ideas, resource needs, and target start dates before promoting them to full projects."
          actionLabel="Create First Plan"
          onAction={() => {
            setForm(emptyPlanForm());
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPlans.map((plan) => (
            <article
              key={plan.id}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span>{plan.category}</span>
                      <span aria-hidden="true">·</span>
                      <PriorityLabel priority={plan.priority} />
                      {plan.estimatedBudget !== undefined && plan.estimatedBudget > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                            {plan.budgetCurrency || 'USD'}{' '}
                            {plan.estimatedBudget.toLocaleString()}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-white mt-1">
                      {plan.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      title="Edit plan"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePlan(plan.id)}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      title="Delete plan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {plan.description && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-2 leading-relaxed">
                    {plan.description}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3 py-3 border-y border-zinc-100 dark:border-zinc-900 text-xs">
                  <div>
                    <p className="text-[11px] text-zinc-500">Expected Start</p>
                    <p className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
                      {formatShortDate(plan.expectedStartDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500">Target Completion</p>
                    <p className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
                      {formatShortDate(plan.expectedCompletionDate)}
                    </p>
                  </div>
                </div>

                {plan.requiredResources.length > 0 && (
                  <div className="mt-3">
                    <p className="text-[11px] text-zinc-500 mb-1">Required Resources</p>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300">
                      {plan.requiredResources.join(' · ')}
                    </p>
                  </div>
                )}

                {plan.referenceLinks.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {plan.referenceLinks.map((lnk) => (
                      <a
                        key={lnk.id}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white inline-flex items-center gap-1 underline underline-offset-2"
                      >
                        <span>{lnk.title}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                {plan.convertedProjectId ? (
                  <div className="flex items-center justify-between w-full">
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Converted to active project
                    </span>
                    <button
                      type="button"
                      onClick={() => openProjectWorkspace(plan.convertedProjectId!)}
                      className="text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline inline-flex items-center gap-1"
                    >
                      Open Project <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const created = convertPlanToProject(plan.id);
                      if (created) {
                        openProjectWorkspace(created.id);
                      }
                    }}
                    className="w-full py-2 px-4 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Rocket className="w-3.5 h-3.5" /> Convert to Active Project
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
                {form.id ? 'Edit Plan' : 'New Plan'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Plan Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Personal Portfolio v3 Launch"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Expected Start Date
                  </label>
                  <input
                    type="date"
                    value={form.expectedStartDate}
                    onChange={(e) =>
                      setForm({ ...form, expectedStartDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Expected Completion Date
                  </label>
                  <input
                    type="date"
                    value={form.expectedCompletionDate}
                    onChange={(e) =>
                      setForm({ ...form, expectedCompletionDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Category
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as Priority })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Est. Budget (Optional)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={form.budgetCurrency}
                      onChange={(e) =>
                        setForm({ ...form, budgetCurrency: e.target.value })
                      }
                      className="w-14 px-2 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                    />
                    <input
                      type="number"
                      min={0}
                      value={form.estimatedBudget}
                      onChange={(e) =>
                        setForm({ ...form, estimatedBudget: e.target.value })
                      }
                      placeholder="0"
                      className="flex-1 px-2.5 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Required Resources (one per line)
                </label>
                <textarea
                  rows={3}
                  value={form.resourcesText}
                  onChange={(e) => setForm({ ...form, resourcesText: e.target.value })}
                  placeholder="Design system assets&#10;Domain registration&#10;Staging server"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Reference Links
                </label>
                {form.referenceLinks.length > 0 && (
                  <div className="space-y-1.5 mb-2">
                    {form.referenceLinks.map((lnk) => (
                      <div
                        key={lnk.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-xs"
                      >
                        <span className="truncate">{lnk.title}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              referenceLinks: prev.referenceLinks.filter(
                                (l) => l.id !== lnk.id
                              ),
                            }))
                          }
                          className="text-zinc-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newLinkTitle}
                    onChange={(e) => setNewLinkTitle(e.target.value)}
                    placeholder="Link label"
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                  />
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    Add Link
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Related Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-black/40">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                {form.id ? 'Save Changes' : 'Save Plan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

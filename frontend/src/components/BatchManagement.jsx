import { ActionButton } from './DockGlass';
/* eslint-disable react-hooks/set-state-in-effect */
import { Dialog } from './common/Dialog';
import { cardButton } from '../utils/interaction';
import { LoadingSkeleton, PendingLabel } from './common/LoadingIndicator';
import { useState, useEffect, useCallback, useMemo } from 'react';
import * as api from '../utils/api';
import { translate as tr, translateValue as tv } from '../i18n';

const sortByRecordDateDesc = (items = []) => [...items].sort((a, b) => {
  const dateCompare = normalizeDate(b.recordDate || b.createdAt).localeCompare(normalizeDate(a.recordDate || a.createdAt));
  if (dateCompare !== 0) return dateCompare;
  return (b.createdAt || '').localeCompare(a.createdAt || '');
});

const normalizeDate = (value = '') => {
  const text = String(value || '').trim();
  if (!text) return '';
  const match = text.match(/^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (!match) return text.slice(0, 10);
  return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
};

const getBeetleSortDate = (beetle) => (
  [beetle.hatchDate, beetle.emergenceDate, beetle.createdAt].map(normalizeDate).filter(Boolean).sort().pop() || ''
);

const sortBeetlesByDateDesc = (items = []) => [...items].sort((a, b) => {
  const dateCompare = getBeetleSortDate(b).localeCompare(getBeetleSortDate(a));
  if (dateCompare !== 0) return dateCompare;
  return (b.createdAt || '').localeCompare(a.createdAt || '');
});

const sortBatchesByActivityDesc = (items = []) => [...items].sort((a, b) => {
  if (a.batchName === '无批次') return 1;
  if (b.batchName === '无批次') return -1;
  const dateCompare = normalizeDate(b.batchStartDate || b.latestActivityDate).localeCompare(normalizeDate(a.batchStartDate || a.latestActivityDate));
  if (dateCompare !== 0) return dateCompare;
  return b.batchName.localeCompare(a.batchName);
});

const getCostCategoryLabel = (category) => (
  category === 'WOOD_CHIPS' ? '🌳 木屑' :
  category === 'JELLY' ? '🍮 果冻' :
  category === 'JELLY_STAND' ? '🍽️ 果冻台' :
  category === 'EQUIPMENT' ? '🛠️ 器材' :
  category === 'BREEDING_BOX' ? '📦 饲养箱' :
  category === 'CLIMBING' ? '🪵 攀爬物' :
  category === 'BEETLE_PURCHASE' ? '🪲 买虫' :
  category === 'SALE' ? '🤝 售出' :
  '📦 其他'
);

const getCostBeetleSummary = (cost) => {
  if (cost.beetlesInfo) {
    try {
      const beetles = JSON.parse(cost.beetlesInfo);
      if (Array.isArray(beetles) && beetles.length > 0) {
        return beetles
          .map(b => [
            b.name || tr('未命名'),
            tv(b.species),
            b.subspecies ? `(${tv(b.subspecies)})` : '',
            tv(b.gender)
          ].filter(Boolean).join(' '))
          .join(tr('、'));
      }
    } catch {
      // Fall back to single beetle fields below.
    }
  }
  return [cost.beetleName, tv(cost.beetleSpecies), tv(cost.beetleGender)].filter(Boolean).join(' ');
};

const BatchGlyph = ({ unassigned = false, size = 20 }) => (
  <svg
    className="batch-glyph"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {unassigned ? (
      <>
        <path d="M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2.2H18.5a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
        <path d="M8 13.5h8" />
      </>
    ) : (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
        <path d="M3.5 9.5h17" />
        <path d="M9.5 13.5h5" />
      </>
    )}
  </svg>
);

const EditGlyph = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

const TrashGlyph = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);

export default function BatchManagement({ showToast, setConfirmModal, currentBatch, setCurrentBatch, onSelectBeetle, onAddBeetle, onNavigateToCosts, onEditCost }) {
  const [batches, setBatches] = useState([]);
  const [batchDetails, setBatchDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [detailsError, setDetailsError] = useState('');

  // Rename states
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState('');

  // Import Modal states
  const [showImportModal, setShowImportModal] = useState(false);
  const [unassignedBeetles, setUnassignedBeetles] = useState([]);
  const [selectedImportIds, setSelectedImportIds] = useState([]);
  const [importing, setImporting] = useState(false);

  const [showImportCostModal, setShowImportCostModal] = useState(false);
  const [unassignedCosts, setUnassignedCosts] = useState([]);
  const [selectedImportCostIds, setSelectedImportCostIds] = useState([]);
  const [importingCost, setImportingCost] = useState(false);

  const [virtualBatches, setVirtualBatches] = useState(() => JSON.parse(localStorage.getItem('virtual_batches') || '[]'));
  const [isCreating, setIsCreating] = useState(false);
  const [newBatchInput, setNewBatchInput] = useState('');
  const [selectedBatchBeetleIds, setSelectedBatchBeetleIds] = useState([]);
  const [selectedBatchCostIds, setSelectedBatchCostIds] = useState([]);
  const [beetleSelectMode, setBeetleSelectMode] = useState(false);
  const [costSelectMode, setCostSelectMode] = useState(false);
  const [beetleMoveTarget, setBeetleMoveTarget] = useState('');
  const [costMoveTarget, setCostMoveTarget] = useState('');
  const [movingBeetles, setMovingBeetles] = useState(false);
  const [movingCosts, setMovingCosts] = useState(false);
  const [deletingBeetles, setDeletingBeetles] = useState(false);
  const [deletingCosts, setDeletingCosts] = useState(false);
  const sortedBatchCosts = useMemo(() => sortByRecordDateDesc(batchDetails?.costs || []), [batchDetails?.costs]);
  const sortedBatchBeetles = useMemo(() => sortBeetlesByDateDesc(batchDetails?.beetles || []), [batchDetails?.beetles]);

  const loadSummary = useCallback(async () => {
    setSummaryError('');
    try {
      const data = await api.request('/api/batches/summary');
      const realNames = data.map(b => b.batchName);
      const validVirtuals = virtualBatches.filter(v => !realNames.includes(v));
      const merged = [...data];
      validVirtuals.forEach(v => {
        merged.push({ batchName: v, totalIncome: 0, totalExpense: 0, beetleCount: 0, batchStartDate: '', isVirtual: true });
      });
      setBatches(sortBatchesByActivityDesc(merged));
    } catch {
      setSummaryError('批次汇总请求失败，请稍后重试');
      showToast('加载批次汇总失败', 'error');
    }
  }, [showToast, virtualBatches]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleCreateBatch = () => {
    const name = newBatchInput.trim();
    if (!name) return showToast('请输入批次名', 'error');
    if (batches.find(b => b.batchName === name)) return showToast('该批次已存在', 'error');
    const newVirtuals = [...virtualBatches, name];
    setVirtualBatches(newVirtuals);
    localStorage.setItem('virtual_batches', JSON.stringify(newVirtuals));
    setNewBatchInput('');
    setIsCreating(false);
    showToast('空批次创建成功', 'success');
  };

  const loadDetails = useCallback(async () => {
    if (!currentBatch) return;
    setLoading(true);
    setDetailsError('');
    try {
      // If virtual, don't fetch from backend
      const isVirt = virtualBatches.includes(currentBatch) && !batches.find(b => b.batchName === currentBatch && !b.isVirtual);
      if (isVirt) {
        setBatchDetails({ beetles: [], costs: [] });
      } else {
        const data = await api.request(`/api/batches/${encodeURIComponent(currentBatch)}`);
        setBatchDetails(data);
      }
    } catch {
      setDetailsError('批次详情请求失败，请稍后重试');
      showToast('加载批次详情失败，已有数据不会因此被清空', 'error');
    } finally {
      setLoading(false);
    }
  }, [currentBatch, showToast, virtualBatches, batches]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    setBatchDetails(null);
    setDetailsError('');
    setSelectedBatchBeetleIds([]);
    setSelectedBatchCostIds([]);
    setBeetleSelectMode(false);
    setCostSelectMode(false);
    setBeetleMoveTarget('');
    setCostMoveTarget('');
  }, [currentBatch]);

  const handleSelectBatch = (batchName) => {
    setCurrentBatch(batchName);
  };

  const calculateProfit = (income, expense) => {
    return (income || 0) - (expense || 0);
  };

  const handleRename = async () => {
    if (!newName.trim()) return showToast('请输入新名称', 'error');
    if (newName.trim() === currentBatch) return setIsRenaming(false);
    const isVirt = batches.find(b => b.batchName === currentBatch)?.isVirtual;
    try {
      if (isVirt) {
        const newVirtuals = virtualBatches.map(v => v === currentBatch ? newName.trim() : v);
        setVirtualBatches(newVirtuals);
        localStorage.setItem('virtual_batches', JSON.stringify(newVirtuals));
        showToast('重命名成功', 'success');
        setIsRenaming(false);
        setCurrentBatch(newName.trim());
      } else {
        await api.request(`/api/batches/${encodeURIComponent(currentBatch)}?newName=${encodeURIComponent(newName.trim())}`, { method: 'PUT' });
        showToast('重命名成功', 'success');
        setIsRenaming(false);
        setCurrentBatch(newName.trim());
        loadSummary();
      }
    } catch {
      showToast('重命名失败', 'error');
    }
  };

  const handleDelete = () => {
    const isVirt = batches.find(b => b.batchName === currentBatch)?.isVirtual;
    confirmAction({
      title: '解散批次',
      message: isVirt ? '确定要删除这个空批次吗？' : '确定要解散此批次吗？该批次下的甲虫和账单将退回到“无批次”状态。',
      onConfirm: async () => {
        setConfirmModal?.(prev => ({ ...prev, show: false }));
        try {
          if (isVirt) {
            const newVirtuals = virtualBatches.filter(v => v !== currentBatch);
            setVirtualBatches(newVirtuals);
            localStorage.setItem('virtual_batches', JSON.stringify(newVirtuals));
            showToast('空批次已删除', 'success');
            setCurrentBatch(null);
          } else {
            await api.request(`/api/batches/${encodeURIComponent(currentBatch)}`, { method: 'DELETE' });
            showToast('批次已解散', 'success');
            setCurrentBatch(null);
            loadSummary();
          }
        } catch {
          showToast('解散失败', 'error');
        }
      },
    });
  };

  const openImportModal = async () => {
    setShowImportModal(true);
    try {
      const data = await api.request('/api/batches/无批次');
      setUnassignedBeetles(data?.beetles || []);
    } catch {
      showToast('加载无批次甲虫失败', 'error');
    }
  };

  const openImportCostModal = async () => {
    setShowImportCostModal(true);
    try {
      const data = await api.request('/api/batches/无批次');
      setUnassignedCosts(data?.costs || []);
    } catch {
      showToast('加载无批次账单失败', 'error');
    }
  };

  const handleImportSubmit = async () => {
    if (selectedImportIds.length === 0) return showToast('请至少选择一只甲虫', 'error');
    setImporting(true);
    try {
      await api.request('/api/beetles/batch-update', {
        method: 'PUT',
        data: { ids: selectedImportIds, batchName: currentBatch }
      });
      showToast('导入成功', 'success');
      setShowImportModal(false);
      setSelectedImportIds([]);
      loadDetails();
      loadSummary();
    } catch {
      showToast('导入失败', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleImportCostSubmit = async () => {
    if (selectedImportCostIds.length === 0) return showToast('请至少选择一笔账单', 'error');
    setImportingCost(true);
    try {
      await api.request('/api/costs/batch-update', {
        method: 'PUT',
        data: { ids: selectedImportCostIds, batchName: currentBatch }
      });
      showToast('导入成功', 'success');
      setShowImportCostModal(false);
      setSelectedImportCostIds([]);
      loadDetails();
      loadSummary();
    } catch {
      showToast('导入失败', 'error');
    } finally {
      setImportingCost(false);
    }
  };

  const getBatchOptions = () => {
    const names = batches.map(b => b.batchName).filter(Boolean);
    return Array.from(new Set(['无批次', ...names, ...virtualBatches])).filter(name => name !== currentBatch);
  };

  const toggleBatchBeetleSelection = (id) => {
    setSelectedBatchBeetleIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const toggleBatchCostSelection = (id) => {
    setSelectedBatchCostIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const toggleBeetleSelectMode = () => {
    setBeetleSelectMode(prev => {
      if (prev) {
        setSelectedBatchBeetleIds([]);
        setBeetleMoveTarget('');
      }
      return !prev;
    });
  };

  const toggleCostSelectMode = () => {
    setCostSelectMode(prev => {
      if (prev) {
        setSelectedBatchCostIds([]);
        setCostMoveTarget('');
      }
      return !prev;
    });
  };

  const renderSelectBox = (checked) => (
    <span className={`batch-select-box${checked ? ' is-checked' : ''}`} aria-hidden="true">
      {checked ? '✓' : ''}
    </span>
  );

  const handleMoveSelectedBeetles = async () => {
    if (selectedBatchBeetleIds.length === 0) return showToast('请至少选择一只甲虫', 'error');
    if (!beetleMoveTarget) return showToast('请选择目标批次', 'error');
    setMovingBeetles(true);
    try {
      await api.request('/api/beetles/batch-update', {
        method: 'PUT',
        data: { ids: selectedBatchBeetleIds, batchName: beetleMoveTarget }
      });
      showToast('甲虫批次已更新', 'success');
      setSelectedBatchBeetleIds([]);
      setBeetleMoveTarget('');
      await loadDetails();
      await loadSummary();
    } catch {
      showToast('分配甲虫批次失败', 'error');
    } finally {
      setMovingBeetles(false);
    }
  };

  const handleMoveSelectedCosts = async () => {
    if (selectedBatchCostIds.length === 0) return showToast('请至少选择一笔账单', 'error');
    if (!costMoveTarget) return showToast('请选择目标批次', 'error');
    setMovingCosts(true);
    try {
      await api.request('/api/costs/batch-update', {
        method: 'PUT',
        data: { ids: selectedBatchCostIds, batchName: costMoveTarget }
      });
      showToast('账单批次已更新', 'success');
      setSelectedBatchCostIds([]);
      setCostMoveTarget('');
      await loadDetails();
      await loadSummary();
    } catch {
      showToast('分配账单批次失败', 'error');
    } finally {
      setMovingCosts(false);
    }
  };

  const confirmAction = ({ title, message, onConfirm }) => {
    if (setConfirmModal) {
      setConfirmModal({
        show: true,
        title,
        message,
        onConfirm
      });
      return;
    }
    if (window.confirm(tr(message))) {
      onConfirm();
    }
  };

  const handleDeleteSelectedBeetles = () => {
    if (selectedBatchBeetleIds.length === 0) return showToast('请至少选择一只甲虫', 'error');
    confirmAction({
      title: '批量删除甲虫',
      message: tr('确定要删除选中的 {count} 只甲虫吗？该操作会同时删除它们的成长记录和繁殖记录，但不会删除账单明细。', {
        count: selectedBatchBeetleIds.length
      }),
      onConfirm: async () => {
        setDeletingBeetles(true);
        try {
          await Promise.all(selectedBatchBeetleIds.map(id => api.request(`/api/beetles/${encodeURIComponent(id)}`, { method: 'DELETE' })));
          showToast('甲虫已删除', 'success');
          setSelectedBatchBeetleIds([]);
          await loadDetails();
          await loadSummary();
        } catch (err) {
          showToast('删除甲虫失败: ' + (err.message || '未知错误'), 'error');
        } finally {
          setDeletingBeetles(false);
          if (setConfirmModal) setConfirmModal(prev => ({ ...prev, show: false }));
        }
      }
    });
  };

  const handleDeleteSelectedCosts = () => {
    if (selectedBatchCostIds.length === 0) return showToast('请至少选择一笔账单', 'error');
    confirmAction({
      title: '批量删除账单',
      message: tr('确定要删除选中的 {count} 笔账单明细吗？只会删除账单记录，不会删除或修改关联甲虫。', {
        count: selectedBatchCostIds.length
      }),
      onConfirm: async () => {
        setDeletingCosts(true);
        try {
          await Promise.all(selectedBatchCostIds.map(id => api.request(`/api/costs/${encodeURIComponent(id)}`, { method: 'DELETE' })));
          showToast('账单明细已删除', 'success');
          setSelectedBatchCostIds([]);
          await loadDetails();
          await loadSummary();
        } catch (err) {
          showToast('删除账单失败: ' + (err.message || '未知错误'), 'error');
        } finally {
          setDeletingCosts(false);
          if (setConfirmModal) setConfirmModal(prev => ({ ...prev, show: false }));
        }
      }
    });
  };

  if (currentBatch) {
    const currentSummary = batches.find(b => b.batchName === currentBatch) || { totalIncome: 0, totalExpense: 0, beetleCount: 0 };
    const profit = calculateProfit(currentSummary.totalIncome, currentSummary.totalExpense);
    const batchOptions = getBatchOptions();

    return (
      <div className="card batch-detail">
        <div className="batch-top">
          <div>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setCurrentBatch(null)}>
              {tr("← 返回全盘")}
            </button>
          </div>

          <div className="batch-heading">
            {isRenaming ? (
              <div className="batch-inline-form">
                <input className="input batch-inline-input" value={newName} onChange={e => setNewName(e.target.value)} placeholder={tr("新批次名")} />
                <ActionButton className="btn btn-primary btn-small" onClick={handleRename}>{tr("保存")}</ActionButton>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setIsRenaming(false)}>{tr("取消")}</button>
              </div>
            ) : (
              <h2 className="batch-title">
                <span className="batch-title-icon"><BatchGlyph unassigned={currentBatch === '无批次'} size={22} /></span>
                <span>{tv(currentBatch)}</span>
              </h2>
            )}

            {currentBatch !== '无批次' && !isRenaming && (
              <div className="batch-tools">
                <button
                  type="button"
                  className="batch-tool-icon"
                  onClick={() => { setIsRenaming(true); setNewName(currentBatch); }}
                  title={tr("修改名称")} aria-label={tr("修改名称")}
                >
                  <EditGlyph />
                </button>
                <button
                  type="button"
                  className="batch-tool-icon batch-tool-danger"
                  onClick={handleDelete}
                  title={tr("解散批次")} aria-label={tr("解散批次")}
                >
                  <TrashGlyph />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 批次内盈亏看板 */}
        <div className="batch-metrics batch-detail-metrics">
          <div className="batch-metric-cell">
            <div className="batch-metric-label">{tr("总支出")}</div>
            <div className="batch-metric-value is-expense">¥{currentSummary.totalExpense?.toFixed(2) || '0.00'}</div>
          </div>
          <div className="batch-metric-cell batch-metric-divider">
            <div className="batch-metric-label">{tr("总收入")}</div>
            <div className="batch-metric-value is-income">¥{currentSummary.totalIncome?.toFixed(2) || '0.00'}</div>
          </div>
          <div className="batch-metric-cell">
            <div className="batch-metric-label">{tr("净利润")}</div>
            <div className={`batch-metric-value ${profit > 0 ? 'is-income' : profit < 0 ? 'is-expense' : ''}`}>
              {profit > 0 ? '+' : profit < 0 ? '-' : ''}¥{Math.abs(profit).toFixed(2)}
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton label={tr("加载中...")} />
        ) : detailsError ? (
          <div role="alert" className="batch-error-banner">
            <div className="batch-error-title">{tr("批次详情暂时加载失败")}</div>
            <div className="batch-error-desc">{tr("请求失败不代表数据为空，请勿重复保存或删除记录。")}</div>
            <button type="button" className="btn btn-ghost btn-small" onClick={loadDetails}>
              {tr("重新加载")}
            </button>
          </div>
        ) : batchDetails ? (
          <div>
            <div className="batch-section-head">
              <h3>{tr("🐛 甲虫 (")}{sortedBatchBeetles.length})</h3>
              <div className="batch-section-tools">
                {beetleSelectMode && (
                  <>
                    <span className="batch-selection-count">{tr("已选")} {selectedBatchBeetleIds.length} {tr("只")}</span>
                    <select className="input batch-move-select" value={beetleMoveTarget} onChange={e => setBeetleMoveTarget(e.target.value)}>
                      <option value="">{tr("目标批次")}</option>
                      {batchOptions.map(name => <option key={name} value={name}>{tv(name)}</option>)}
                    </select>
                    <button type="button" className="btn btn-ghost btn-small batch-chip-accent" onClick={handleMoveSelectedBeetles} disabled={movingBeetles}>
                      {movingBeetles ? tr("分配中...") : tr("批量分配")}
                    </button>
                    <button type="button" className="btn btn-ghost btn-small batch-chip-danger" onClick={handleDeleteSelectedBeetles} disabled={deletingBeetles}>
                      <PendingLabel pending={deletingBeetles} label={tr("删除中...")}>{tr("批量删除")}</PendingLabel>
                    </button>
                  </>
                )}
                <button type="button" className={`btn btn-ghost btn-small${beetleSelectMode ? ' batch-chip-accent' : ''}`} onClick={toggleBeetleSelectMode}>
                  {beetleSelectMode ? tr("完成") : tr("编辑")}
                </button>
                {currentBatch !== '无批次' ? (
                  <button type="button" className="btn btn-ghost btn-small" onClick={openImportModal}>
                    {tr("➕ 添加/导入甲虫")}
                  </button>
                ) : (
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => onAddBeetle('')}>
                    {tr("➕ 添加甲虫")}
                  </button>
                )}
              </div>
            </div>
            <div className="specimen-grid batch-specimen-list">
              {sortedBatchBeetles.map(b => {
                const selected = selectedBatchBeetleIds.includes(b.id);
                return (
                <div key={b.id} {...cardButton} onClick={() => beetleSelectMode ? toggleBatchBeetleSelection(b.id) : onSelectBeetle(b)} aria-pressed={beetleSelectMode ? selected : undefined} className={`list-card specimen-card${selected ? ' is-selected' : ''}`}>
                  {beetleSelectMode && (
                    <div className={`specimen-select-row${selected ? ' is-selected' : ''}`}>
                      {renderSelectBox(selected)}
                      {tr("选择")}
                    </div>
                  )}
                  <div className="specimen-card-name">{b.name || tr("未命名")}</div>
                  <div className="specimen-card-meta">
                    {tv(b.species)}
                    {b.subspecies ? ` (${tv(b.subspecies)})` : ''}
                    {b.bloodline ? ` [${tv(b.bloodline)}]` : ''}
                    {b.beetleType ? ` - ${tv(b.beetleType)}` : ''}
                    {b.gender && b.gender !== '未辨识' ? ` - ${tv(b.gender)}` : ''}
                  </div>
                  <div className="specimen-card-date">
                    {tr("入棚:")} {b.hatchDate || b.emergenceDate || tr("未知")}
                  </div>
                  {b.notes && (
                    <div className="specimen-notes">
                      {b.notes}
                    </div>
                  )}
                  {b.imageUrls && (
                    <div className="specimen-thumbs">
                      {b.imageUrls.split(',').filter(u => u).slice(0,3).map((url, i) => (
                        <img key={i} src={url.startsWith('http') ? url : api.getApiBase() + url} alt="thumb" />
                      ))}
                    </div>
                  )}
                </div>
                );
              })}
              {sortedBatchBeetles.length === 0 && (
                <div className="batch-inline-empty">{tr("暂无甲虫记录")}</div>
              )}
            </div>

            <div className="batch-section-head">
              <h3>{tr("💰 账单明细 (")}{sortedBatchCosts.length})</h3>
              <div className="batch-section-tools">
                {costSelectMode && (
                  <>
                    <span className="batch-selection-count">{tr("已选")} {selectedBatchCostIds.length} {tr("笔")}</span>
                    <select className="input batch-move-select" value={costMoveTarget} onChange={e => setCostMoveTarget(e.target.value)}>
                      <option value="">{tr("目标批次")}</option>
                      {batchOptions.map(name => <option key={name} value={name}>{tv(name)}</option>)}
                    </select>
                    <button type="button" className="btn btn-ghost btn-small batch-chip-accent" onClick={handleMoveSelectedCosts} disabled={movingCosts}>
                      {movingCosts ? tr("分配中...") : tr("批量分配")}
                    </button>
                    <button type="button" className="btn btn-ghost btn-small batch-chip-danger" onClick={handleDeleteSelectedCosts} disabled={deletingCosts}>
                      <PendingLabel pending={deletingCosts} label={tr("删除中...")}>{tr("批量删除")}</PendingLabel>
                    </button>
                  </>
                )}
                <button type="button" className={`btn btn-ghost btn-small${costSelectMode ? ' batch-chip-accent' : ''}`} onClick={toggleCostSelectMode}>
                  {costSelectMode ? tr("完成") : tr("编辑")}
                </button>
                {currentBatch !== '无批次' ? (
                  <button type="button" className="btn btn-ghost btn-small" onClick={openImportCostModal}>
                    {tr("➕ 添加/导入账单")}
                  </button>
                ) : (
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => onNavigateToCosts('add')}>
                    {tr("➕ 添加账单")}
                  </button>
                )}
              </div>
            </div>

            <div className="batch-cost-list">
              {sortedBatchCosts.map(c => {
                const beetleSummary = getCostBeetleSummary(c);
                const selected = selectedBatchCostIds.includes(c.id);
                return (
                  <div
                    key={c.id} className={`batch-cost${selected ? ' is-selected' : ''}${costSelectMode ? ' has-select' : ''}`}
                    {...cardButton} onClick={() => costSelectMode ? toggleBatchCostSelection(c.id) : onEditCost?.(c.id)} aria-pressed={costSelectMode ? selected : undefined}
                    title={costSelectMode ? tr("点击选择此账单") : tr("点击编辑此账单")}
                  >
                    {costSelectMode && renderSelectBox(selected)}
                    <div className="batch-cost-body">
                      <div className="batch-cost-title-row">
                        <span className={`batch-type-pill ${c.type === 'INCOME' ? 'is-income' : 'is-expense'}`}>
                          {c.type === 'INCOME' ? tr("收入") : tr("支出")}
                        </span>
                        <span className="batch-cost-desc">
                          {tr(getCostCategoryLabel(c.category))}
                          {c.description ? ` - ${c.description}` : ''}
                        </span>
                      </div>
                      {beetleSummary && (
                        <div className="batch-cost-beetles">
                          {beetleSummary}
                        </div>
                      )}
                      <div className="batch-cost-date">{c.recordDate}</div>
                    </div>
                    <div className={`batch-cost-amount ${c.type === 'INCOME' ? 'is-income' : 'is-expense'}`}>
                      {c.type === 'INCOME' ? '+' : '-'}¥{c.amount?.toFixed(2)}
                    </div>
                  </div>
                );
              })}
              {sortedBatchCosts.length === 0 && (
                <div className="batch-inline-empty">{tr("暂无账单记录")}</div>
              )}
            </div>
          </div>
        ) : (
          <div className="batch-inline-empty">{tr("准备加载批次详情...")}</div>
        )}

        {showImportModal && (
          <Dialog className="modal-overlay" label={tr("📦 添加 / 导入甲虫")} onClose={() => setShowImportModal(false)}>
            <div className="card import-panel">
              <div className="dialog-heading">
                <h3 style={{ margin: 0 }}>{tr("📦 添加 / 导入甲虫")}</h3>
                <button type="button" className="btn-ghost" aria-label={tr("关闭")} onClick={() => setShowImportModal(false)}>✕</button>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                {tr("这里只显示尚未归入任何批次的甲虫。手工录入的新甲虫会直接加入当前批次，无需再次导入。")}
              </p>

              <div style={{ maxHeight: '300px', overflowY: 'auto', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {unassignedBeetles.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px', background: 'var(--glass-soft)', border: '1px solid var(--glass-line)', borderRadius: '12px' }}>{tr("当前没有无批次的散客甲虫")}</div>
                ) : (
                  unassignedBeetles.map(b => (
                    <label key={b.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--glass-soft)', borderRadius: '12px', cursor: 'pointer', border: selectedImportIds.includes(b.id) ? '1px solid var(--accent-color)' : '1px solid var(--glass-line)' }}>
                      <input
                        type="checkbox"
                        checked={selectedImportIds.includes(b.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedImportIds(prev => [...prev, b.id]);
                          else setSelectedImportIds(prev => prev.filter(id => id !== b.id));
                        }}
                        style={{ transform: 'scale(1.2)' }}
                      />
                      <div>
                        <div style={{ fontWeight: 'bold' }}>{b.name || tr("未命名")}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{tv(b.species)} - {tv(b.gender)}</div>
                      </div>
                    </label>
                  ))
                )}
              </div>
              <div style={{ display: 'flex', gap: '12px', flexDirection: 'column' }}>
                <ActionButton className="btn btn-primary btn-full" onClick={handleImportSubmit} disabled={selectedImportIds.length === 0 || importing}>
                  {importing ? tr("导入中...") : tr('确认导入选中 ({count} 只)', { count: selectedImportIds.length })}
                </ActionButton>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '2px 0' }}><div style={{ flex: 1, height: '1px', background: 'var(--glass-line)' }} /><span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{tr("或者")}</span><div style={{ flex: 1, height: '1px', background: 'var(--glass-line)' }} /></div>
                <button className="btn btn-ghost btn-full" onClick={() => { setShowImportModal(false); onAddBeetle(currentBatch); }}>
                  {tr("➕ 手工录入并加入当前批次")}
                </button>
              </div>
            </div>
          </Dialog>
        )}

        {showImportCostModal && (
          <Dialog className="modal-overlay" label={tr("💰 添加 / 导入账单")} onClose={() => setShowImportCostModal(false)}>
            <div className="card import-panel">
              <div className="dialog-heading">
                <h3 style={{ margin: 0 }}>{tr("💰 添加 / 导入账单")}</h3>
                <button type="button" className="btn-ghost" aria-label={tr("关闭")} onClick={() => setShowImportCostModal(false)}>✕</button>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>{tr("从“无批次”账单中选择导入，或手工新建一笔：")}</p>

              <div style={{ maxHeight: '300px', overflowY: 'auto', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {unassignedCosts.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px', background: 'var(--glass-soft)', border: '1px solid var(--glass-line)', borderRadius: '12px' }}>{tr("当前没有无批次的账单记录")}</div>
                ) : (
                  unassignedCosts.map(c => (
                    <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--glass-soft)', borderRadius: '12px', cursor: 'pointer', border: selectedImportCostIds.includes(c.id) ? '1px solid var(--accent-color)' : '1px solid var(--glass-line)' }}>
                      <input
                        type="checkbox"
                        checked={selectedImportCostIds.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedImportCostIds(prev => [...prev, c.id]);
                          else setSelectedImportCostIds(prev => prev.filter(id => id !== c.id));
                        }}
                        style={{ transform: 'scale(1.2)' }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 'bold' }}>
                            {c.category === 'WOOD_CHIPS' ? tr("🌳 木屑") :
                             c.category === 'JELLY' ? tr("🍮 果冻") :
                             c.category === 'JELLY_STAND' ? tr("🍽️ 果冻台") :
                             c.category === 'EQUIPMENT' ? tr("🛠️ 器材") :
                             c.category === 'BREEDING_BOX' ? tr("📦 饲养箱") :
                             c.category === 'CLIMBING' ? tr("🪵 攀爬物") :
                             c.category === 'BEETLE_PURCHASE' ? tr("🪲 买虫") :
                             c.category === 'SALE' ? tr("🤝 售出") : tr("📦 其他")}
                          </span>
                          <span style={{ color: c.type === 'INCOME' ? 'var(--cost-income)' : 'var(--cost-expense)', fontWeight: 'bold' }}>
                            {c.type === 'INCOME' ? '+' : '-'}¥{c.amount?.toFixed(2)}
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>{c.recordDate} {c.description ? `- ${c.description}` : ''}</div>
                      </div>
                    </label>
                  ))
                )}
              </div>
              <div style={{ display: 'flex', gap: '12px', flexDirection: 'column' }}>
                <ActionButton className="btn btn-primary btn-full" onClick={handleImportCostSubmit} disabled={selectedImportCostIds.length === 0 || importingCost}>
                  {importingCost ? tr("导入中...") : tr('确认导入选中 ({count} 笔)', { count: selectedImportCostIds.length })}
                </ActionButton>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '2px 0' }}><div style={{ flex: 1, height: '1px', background: 'var(--glass-line)' }} /><span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{tr("或者")}</span><div style={{ flex: 1, height: '1px', background: 'var(--glass-line)' }} /></div>
                <button className="btn btn-ghost btn-full" onClick={() => { setShowImportCostModal(false); onNavigateToCosts('add'); }}>
                  {tr("➕ 手工录入新账单")}
                </button>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  const globalIncome = batches.reduce((sum, b) => sum + (b.totalIncome || 0), 0);
  const globalExpense = batches.reduce((sum, b) => sum + (b.totalExpense || 0), 0);
  const globalProfit = globalIncome - globalExpense;
  const globalBeetles = batches.reduce((sum, b) => sum + (b.beetleCount || 0), 0);

  return (
    <div className="batch-home">
      <div className="batch-header batch-station-header">
        <div className="batch-station-title-wrap">
          <h2 className="batch-station-title">{tr("📦 批次管理看板")}</h2>
        </div>
        {isCreating ? (
          <div className="batch-inline-form">
            <input
              type="text"
              className="input batch-create-input"
              value={newBatchInput}
              onChange={e => setNewBatchInput(e.target.value)}
              placeholder={tr("输入新批次名")}
            />
            <ActionButton className="btn btn-primary btn-small" onClick={handleCreateBatch}>{tr("保存")}</ActionButton>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setIsCreating(false)}>{tr("取消")}</button>
          </div>
        ) : (
          <ActionButton className="btn btn-primary batch-create-btn" onClick={() => setIsCreating(true)}>
            {tr("➕ 新建空批次")}
          </ActionButton>
        )}
        <div className="batch-scale-rule" aria-hidden="true" />
      </div>

      {summaryError && (
        <div role="alert" className="batch-error-banner">
          <div className="batch-error-title">{tr("批次汇总暂时加载失败")}</div>
          <div className="batch-error-desc">{tr("请求失败不代表批次或记录为空。")}</div>
          <button type="button" className="btn btn-ghost btn-small" onClick={loadSummary}>
            {tr("重新加载")}
          </button>
        </div>
      )}

      {batches.length > 0 && (
        <div
          className="card batch-overview"
          {...cardButton} onClick={() => onNavigateToCosts('summary')}
          title={tr("点击查看详细财务大盘")}
        >
          <div className="batch-overview-head">
            <span className="batch-overview-label">
              {tr("全盘总盈亏")} <span className="batch-overview-hint">{tr("(点击查看明细)")}</span>
            </span>
            <div className={`batch-overview-profit ${globalProfit >= 0 ? 'is-income' : 'is-expense'}`}>
              {globalProfit >= 0 ? '+' : '-'}¥{Math.abs(globalProfit).toFixed(2)}
            </div>
          </div>
          <div className="batch-metrics batch-overview-metrics">
            <div className="batch-metric-cell">
              <div className="batch-metric-label">{tr("总支出")}</div>
              <div className="batch-metric-value is-expense">¥{globalExpense.toFixed(2)}</div>
            </div>
            <div className="batch-metric-cell batch-metric-divider">
              <div className="batch-metric-label">{tr("总收入")}</div>
              <div className="batch-metric-value is-income">¥{globalIncome.toFixed(2)}</div>
            </div>
            <div className="batch-metric-cell">
              <div className="batch-metric-label">{tr("总在棚甲虫")}</div>
              <div className="batch-metric-value">{globalBeetles} {tr("只")}</div>
            </div>
          </div>
        </div>
      )}

      {batches.length === 0 ? (
        summaryError ? null : (
          <div className="card batch-empty-station">
            <svg className="batch-empty-emblem" width="54" height="42" viewBox="0 0 54 42" fill="none" aria-hidden="true">
              <rect x="4" y="6" width="46" height="24" rx="7" stroke="var(--brass-line)" strokeWidth="1.4" />
              <path d="M12 18h30" stroke="var(--accent-color)" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="6" y1="37" x2="48" y2="37" stroke="var(--brass-line)" strokeWidth="1.2" />
              <path d="M10 34v3M16 35v2M22 33v4M28 35v2M34 34v3M40 35v2M44 33v4" stroke="var(--brass)" strokeWidth="1.15" strokeLinecap="round" />
            </svg>
            <div className="batch-empty-text">{tr("当前没有任何批次记录")}</div>
          </div>
        )
      ) : (
        <div className="batch-grid">
          {batches.map((b, idx) => {
            const profit = calculateProfit(b.totalIncome, b.totalExpense);
            return (
              <div
                key={idx}
                className="card list-card batch-card"
                {...cardButton} onClick={() => handleSelectBatch(b.batchName)}
              >
                <div className="batch-card-head">
                  <div className="batch-card-identity">
                    <div className="batch-card-name">
                      <span className="batch-card-icon"><BatchGlyph unassigned={b.batchName === '无批次'} size={19} /></span>
                      <span>{tv(b.batchName)}</span>
                    </div>
                    {(b.batchStartDate || b.latestActivityDate) && (
                      <div className="batch-card-date">
                        {tr("起始日期:")} {b.batchStartDate || b.latestActivityDate}
                      </div>
                    )}
                  </div>
                  <div className="batch-card-profit-wrap">
                    <div className="batch-metric-label">{tr("总净利润")}</div>
                    <div className={`batch-card-profit ${profit > 0 ? 'is-income' : profit < 0 ? 'is-expense' : ''}`}>
                      {profit > 0 ? '+' : profit < 0 ? '-' : ''}¥{Math.abs(profit).toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="batch-metrics batch-card-metrics">
                  <div className="batch-metric-cell">
                    <div className="batch-metric-label">{tr("总支出")}</div>
                    <div className="batch-metric-value is-expense">¥{b.totalExpense?.toFixed(2) || '0.00'}</div>
                  </div>
                  <div className="batch-metric-cell batch-metric-divider">
                    <div className="batch-metric-label">{tr("总收入")}</div>
                    <div className="batch-metric-value is-income">¥{b.totalIncome?.toFixed(2) || '0.00'}</div>
                  </div>
                  <div className="batch-metric-cell">
                    <div className="batch-metric-label">{tr("甲虫数量")}</div>
                    <div className="batch-metric-value">{b.beetleCount || 0} {tr("只")}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

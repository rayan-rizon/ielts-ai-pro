import { m } from 'framer-motion';
import { Plus } from 'lucide-react';
import { ADMIN_TAB_SKELETONS } from '@/features/admin/adminTabs';
import {
  AdminButton,
  AdminPageHeader,
  AdminPageSkeleton,
  STAGGER_CONTAINER,
  FADE_UP,
} from './ui/primitives';
import { useReferralManagement } from './referral/useReferralManagement';
import { ReferralKpis } from './referral/ReferralKpis';
import { RewardTiersList } from './referral/RewardTiersList';
import { TopAdvocatesTable } from './referral/TopAdvocatesTable';
import { RewardTierModals } from './referral/RewardTierModals';

export default function ReferralManagement() {
  const {
    tiers,
    stats,
    conversion,
    loading,
    saving,
    showAddModal,
    setShowAddModal,
    editingTier,
    formData,
    setFormData,
    tierToDelete,
    setTierToDelete,
    deletingTier,
    openAddModal,
    openEditModal,
    handleSave,
    confirmDeleteTier,
    handleToggleActive,
  } = useReferralManagement();

  if (loading) {
    return <AdminPageSkeleton {...ADMIN_TAB_SKELETONS.referrals} />;
  }

  return (
    <m.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-4 pb-10"
    >
      <m.div variants={FADE_UP}>
        <AdminPageHeader
          title="Referrals"
          description="Milestone rewards, bonus evaluation credits, and top advocates"
          tip="Tiers unlock at the referral target. Deactivation stops new rewards."
        >
          <AdminButton onClick={openAddModal}>
            <Plus className="w-3.5 h-3.5" />
            Add tier
          </AdminButton>
        </AdminPageHeader>
      </m.div>

      <m.div variants={FADE_UP}>
        <ReferralKpis stats={stats} conversion={conversion} tiers={tiers} />
      </m.div>

      <m.div variants={FADE_UP}>
        <RewardTiersList
          tiers={tiers}
          onToggleActive={handleToggleActive}
          onEditTier={openEditModal}
          onDeleteTier={setTierToDelete}
        />
      </m.div>

      <m.div variants={FADE_UP}>
        <TopAdvocatesTable stats={stats} conversion={conversion} />
      </m.div>

      <RewardTierModals
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}
        editingTier={editingTier}
        formData={formData}
        setFormData={setFormData}
        saving={saving}
        onSave={handleSave}
        tierToDelete={tierToDelete}
        setTierToDelete={setTierToDelete}
        deletingTier={deletingTier}
        onDeleteConfirm={confirmDeleteTier}
      />
    </m.div>
  );
}

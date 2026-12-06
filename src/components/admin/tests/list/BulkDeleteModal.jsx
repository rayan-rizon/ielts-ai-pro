import React from 'react';
import RefinedDeleteModal from '@/components/admin/shared/RefinedDeleteModal';

const BulkDeleteModal = ({ count, confirmationKey, isOpen, onClose, onConfirm }) => {
  if (count === 0) return null;

  return (
    <RefinedDeleteModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Delete tests forever"
      description={`Removes ${count} tests and their questions. Tests with student results stay archived.`}
      itemIdentifier={`${count} test${count > 1 ? 's' : ''} selected for deletion`}
      confirmText={`DELETE ${count} TESTS`}
      confirmationKey={confirmationKey}
      data-oid="el3qwer"
    />
  );
};

export default BulkDeleteModal;

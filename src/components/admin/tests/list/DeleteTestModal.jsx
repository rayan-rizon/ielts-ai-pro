import React from 'react';
import RefinedDeleteModal from '@/components/admin/shared/RefinedDeleteModal';

const DeleteTestModal = ({ test, isOpen, onClose, onConfirm }) => {
  if (!test) return null;

  return (
    <RefinedDeleteModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Delete test forever"
      description="Removes the test and its questions. A test with student results stays archived."
      confirmText={test.title || test.id}
      confirmationKey={test.id}
      data-oid="4z9k3h7"
    />
  );
};

export default DeleteTestModal;

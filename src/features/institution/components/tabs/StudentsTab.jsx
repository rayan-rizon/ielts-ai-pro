import React, { useState } from 'react';
import { AddStudents } from '../students/AddStudents';
import { StudentRoster } from '../students/StudentRoster';
import { useInstitutionProgress } from '../../services/useInstitutionProgress';

// Students page: add students (into a batch if chosen), then the progress roster.
export function StudentsTab({
  institution,
  seats,
  allocations,
  orderId,
  setOrderId,
  open,
  act,
  busy,
  usable,
  csv,
  setCsv,
  importResults,
  setImportResults,
  importCsv,
  admin,
  joinLinks = [],
  onBuySeats,
  inviteCall = null,
}) {
  const progress = useInstitutionProgress(institution.id);
  const [addBatch, setAddBatch] = useState('');
  const statusActive = institution.status === 'active';
  const after = async (action, fields) => {
    const result = await act(action, fields);
    if (result) progress.reload();
    return result;
  };
  const rowProps = { admin, busy, usable, statusActive, act: after, open };
  const live = progress.data.batches;
  return (
    <div className="space-y-4">
      <AddStudents
        {...{ institution, seats, allocations, orderId, setOrderId, busy, joinLinks }}
        act={after}
        batches={live}
        batchId={live.some((b) => b.id === addBatch) ? addBatch : ''}
        onBatchChange={setAddBatch}
        upload={{
          csv,
          setCsv,
          importResults,
          setImportResults,
          importCsv: () => importCsv(addBatch || null).then(progress.reload),
        }}
        onBuySeats={onBuySeats}
        inviteCall={inviteCall}
      />
      <StudentRoster
        seats={seats}
        progress={progress}
        busy={busy}
        rowProps={rowProps}
        onBatchSave={(fields) => after('batch_save', fields)}
        onBatchRemove={(batchId) => after('batch_archive', { batch_id: batchId })}
        onMove={(seatIds, batchId) =>
          after('batch_assign', { seat_ids: seatIds, batch_id: batchId })
        }
      />
    </div>
  );
}

export default StudentsTab;

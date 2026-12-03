package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.SyncOperationRecord;
import com.chatakedar.khazana.enums.SyncOperationStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SyncOperationRepository extends JpaRepository<SyncOperationRecord, Long> {
    Optional<SyncOperationRecord> findByOperationId(String operationId);

    long countByWorkspaceIdAndStatus(Long workspaceId, SyncOperationStatus status);

    List<SyncOperationRecord> findByWorkspaceIdOrderByCreatedAtDesc(Long workspaceId, Pageable pageable);
}

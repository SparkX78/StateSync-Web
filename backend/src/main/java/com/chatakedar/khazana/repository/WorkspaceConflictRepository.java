package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.WorkspaceConflict;
import com.chatakedar.khazana.enums.ConflictStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkspaceConflictRepository extends JpaRepository<WorkspaceConflict, Long> {
    List<WorkspaceConflict> findByUserIdAndStatusOrderByCreatedAtDesc(Long userId, ConflictStatus status);
    List<WorkspaceConflict> findByUserIdOrderByCreatedAtDesc(Long userId);
    long countByUserIdAndStatus(Long userId, ConflictStatus status);
    List<WorkspaceConflict> findByWorkspaceIdAndStatus(Long workspaceId, ConflictStatus status);
}

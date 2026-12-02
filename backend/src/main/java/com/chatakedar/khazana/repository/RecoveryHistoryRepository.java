package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.RecoveryHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RecoveryHistoryRepository extends JpaRepository<RecoveryHistory, Long> {
    List<RecoveryHistory> findTop20ByWorkspaceIdOrderByCreatedAtDesc(Long workspaceId);
}

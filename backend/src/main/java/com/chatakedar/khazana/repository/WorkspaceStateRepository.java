package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.WorkspaceState;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WorkspaceStateRepository extends JpaRepository<WorkspaceState, Long> {
    Optional<WorkspaceState> findByUserIdAndWorkspaceKey(Long userId, String workspaceKey);
}

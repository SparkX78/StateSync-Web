package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.WorkspaceState;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WorkspaceStateRepository extends JpaRepository<WorkspaceState, Long> {
    Optional<WorkspaceState> findByUserIdAndWorkspaceKey(Long userId, String workspaceKey);

    @Query("SELECT w FROM WorkspaceState w JOIN FETCH w.user WHERE w.id = :id")
    Optional<WorkspaceState> findByIdWithUser(@Param("id") Long id);
}

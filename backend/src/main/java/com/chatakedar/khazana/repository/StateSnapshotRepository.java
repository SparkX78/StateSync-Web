package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.StateSnapshot;
import com.chatakedar.khazana.enums.SnapshotType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface StateSnapshotRepository extends JpaRepository<StateSnapshot, Long> {
    Optional<StateSnapshot> findByWorkspaceIdAndVersion(Long workspaceId, Long version);

    Optional<StateSnapshot> findTopByWorkspaceIdOrderByVersionDesc(Long workspaceId);

    Optional<StateSnapshot> findTopByWorkspaceIdAndSnapshotTypeAndVersionLessThanEqualOrderByVersionDesc(
            Long workspaceId,
            SnapshotType snapshotType,
            Long version
    );

    Page<StateSnapshot> findByWorkspaceIdOrderByVersionDesc(Long workspaceId, Pageable pageable);

    long countByWorkspaceId(Long workspaceId);
}

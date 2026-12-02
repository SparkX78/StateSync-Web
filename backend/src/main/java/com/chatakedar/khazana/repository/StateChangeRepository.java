package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.StateChange;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StateChangeRepository extends JpaRepository<StateChange, Long> {
    List<StateChange> findByWorkspaceIdAndToVersionGreaterThanAndToVersionLessThanEqualOrderByToVersionAsc(
            Long workspaceId,
            Long fromExclusive,
            Long toInclusive
    );
}

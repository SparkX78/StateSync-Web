package com.chatakedar.khazana.repository;

import com.chatakedar.khazana.entity.ActiveDeviceSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ActiveDeviceSessionRepository extends JpaRepository<ActiveDeviceSession, Long> {
    Optional<ActiveDeviceSession> findBySessionId(String sessionId);
    List<ActiveDeviceSession> findByUserIdOrderByLastActivityAtDesc(Long userId);
}

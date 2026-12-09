package com.example.locationBackEnd.repository;

import com.example.locationBackEnd.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findTop30ByOrderByCreatedAtDesc();
    long countByReadAtIsNull();

    @Modifying
    @Transactional
    @Query("update Notification n set n.readAt = :now where n.readAt is null")
    void markAllRead(@Param("now") LocalDateTime now);

    boolean existsByTypeAndTitleAndCreatedAtAfter(String type, String title, LocalDateTime after);

    List<Notification> findTop100ByOrderByCreatedAtDesc();

    @Modifying @Transactional
    @Query("update Notification n set n.readAt = :t where n.id = :id and n.readAt is null")
    int markRead(@Param("id") Long id, @Param("t") LocalDateTime t);
}

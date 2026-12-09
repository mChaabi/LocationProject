package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.Notification;
import com.example.locationBackEnd.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/notifications") @RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost:4200")
public class NotificationController {
    private final NotificationRepository repo;
    public record Feed(List<Notification> items, long unread) {}

    @GetMapping
    public Feed feed() { return new Feed(repo.findTop30ByOrderByCreatedAtDesc(), repo.countByReadAtIsNull()); }
    @PostMapping("/read-all") public void readAll() { repo.markAllRead(LocalDateTime.now()); }

    @PostMapping("/{id}/read") public void read(@PathVariable Long id) { repo.markRead(id, LocalDateTime.now()); }
}

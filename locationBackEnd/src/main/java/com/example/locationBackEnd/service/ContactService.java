package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContactRequestDTO;
import com.example.locationBackEnd.entity.Contact;
import com.example.locationBackEnd.mapper.ContactMapper;
import com.example.locationBackEnd.repository.ContactRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ContactService {

    private final ContactRepository contactRepository;
    private final ContactMapper contactMapper;
    private final NotificationService notifications;

    @Transactional
    public Contact createMessage(ContactRequestDTO dto) {
        Contact saved = contactRepository.save(contactMapper.toEntity(dto));
        notifications.publish("MESSAGE", "Nouveau message : " + saved.getSujet(), saved.getNomComplet() + " · " + saved.getEmail(), "/admin?tab=messages", null);
        return saved;
    }

    public List<Contact> list(String status, String q) {
        String needle = q == null ? "" : q.trim().toLowerCase();
        return contactRepository.findAllByOrderByDateEnvoiDesc().stream()
                .filter(c -> status == null || status.isBlank() || c.getStatut().name().equalsIgnoreCase(status))
                .filter(c -> needle.isEmpty() || (c.getNomComplet() + " " + c.getEmail() + " " + c.getSujet() + " " + c.getMessage()).toLowerCase().contains(needle))
                .toList();
    }
    public long unread() { return contactRepository.findAll().stream().filter(c -> c.getStatut() == Contact.Status.NEW).count(); }

    @Transactional
    public Contact setStatus(Long id, Contact.Status s) {
        Contact c = contactRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Message introuvable"));
        c.setStatut(s);
        if (s != Contact.Status.NEW && c.getLueLe() == null) c.setLueLe(LocalDateTime.now());
        return c;
    }
    public void delete(Long id) { contactRepository.deleteById(id); }

    public Contact one(Long id) { return contactRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Message introuvable")); }
}
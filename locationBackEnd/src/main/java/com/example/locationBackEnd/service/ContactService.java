package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.ContactRequestDTO;
import com.example.locationBackEnd.entity.Contact;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.mapper.ContactMapper;
import com.example.locationBackEnd.repository.ContactRepository;
import com.example.locationBackEnd.repository.UserRepository;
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
    private final UserRepository users;

    @Transactional
    public Contact createMessage(ContactRequestDTO dto) {
        Contact saved = contactRepository.save(contactMapper.toEntity(dto));
        notifications.publish("MESSAGE", "Nouveau message : " + saved.getSujet(), saved.getNomComplet() + " · " + saved.getEmail(), "/admin?tab=messages", null);
        return saved;
    }

    public record View(Long id, String nomComplet, String email, String telephone, String sujet, String message, LocalDateTime dateEnvoi, Contact.Status statut) {}

    private View view(Contact c) {
        String phone = c.getTelephone();
        if (phone == null || phone.isBlank())
            phone = users.findByEmail(c.getEmail()).or(() -> users.findByEmail(c.getEmail().toLowerCase()))
                    .map(User::getTelephone).filter(p -> p != null && !p.isBlank() && !p.equals("-")).orElse(null);
        return new View(c.getId(), c.getNomComplet(), c.getEmail(), phone, c.getSujet(), c.getMessage(), c.getDateEnvoi(), c.getStatut());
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

    public View one(Long id) { return view(contactRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Message introuvable"))); }
}
package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.dto.ContactRequestDTO;
import com.example.locationBackEnd.entity.Contact;
import com.example.locationBackEnd.service.ContactService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/contacts", "/contact"})
@RequiredArgsConstructor
public class ContactController {
    private final ContactService service;

    @PostMapping({"/send", ""})
    public ResponseEntity<Map<String, Object>> create(@Valid @RequestBody ContactRequestDTO dto) {
        Contact saved = service.createMessage(dto);
        Map<String, Object> response = new HashMap<>();
        response.put("message", "Votre message a été envoyé avec succès !");
        response.put("data", saved);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @GetMapping @PreAuthorize("@perms.can('MANAGE_MESSAGES')")
    public List<Contact> list(@RequestParam(required = false) String status, @RequestParam(required = false) String q) { return service.list(status, q); }

    @GetMapping("/unread-count") @PreAuthorize("@perms.can('MANAGE_MESSAGES')")
    public Map<String, Long> unread() { return Map.of("count", service.unread()); }

    @PutMapping("/{id}/status") @PreAuthorize("@perms.can('MANAGE_MESSAGES')")
    public Contact status(@PathVariable Long id, @RequestParam Contact.Status value) { return service.setStatus(id, value); }

    @DeleteMapping("/{id}") @PreAuthorize("@perms.can('MANAGE_MESSAGES')") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) { service.delete(id); }

    @GetMapping("/{id}")
    @PreAuthorize("@perms.can('MANAGE_MESSAGES')")
    public ContactService.View one(@PathVariable Long id) {
        return service.one(id);
    }
}
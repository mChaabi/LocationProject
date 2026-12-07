package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.service.FinanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/finance")
@RequiredArgsConstructor
@PreAuthorize("@perms.can('VIEW_FINANCES')")
public class FinanceController {
    private final FinanceService service;
    @GetMapping("/summary")
    public FinanceService.Summary summary(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = to != null ? to : LocalDate.now();
        return service.summary(from != null ? from : end.withDayOfYear(1), end);
    }
}
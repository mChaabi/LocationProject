package com.example.locationBackEnd.controller;

import com.example.locationBackEnd.entity.Expense;
import com.example.locationBackEnd.service.ExpenseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/expenses")
@RequiredArgsConstructor
@PreAuthorize("@perms.can('MANAGE_MAINTENANCE')")
public class ExpenseController {
    private final ExpenseService service;

    @GetMapping
    public ExpenseService.Result list(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                      @RequestParam(required = false) String carId, @RequestParam(required = false) Expense.Category category) {
        LocalDate end = to != null ? to : LocalDate.now();
        return service.list(from != null ? from : end.minusMonths(12), end, carId, category);
    }
    @GetMapping("/due") public List<ExpenseService.Due> due() { return service.due(); }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED) public ExpenseService.View create(@Valid @RequestBody Expense e) { return service.save(null, e); }
    @PutMapping("/{id}") public ExpenseService.View update(@PathVariable Long id, @Valid @RequestBody Expense e) { return service.save(id, e); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable Long id) { service.delete(id); }
}
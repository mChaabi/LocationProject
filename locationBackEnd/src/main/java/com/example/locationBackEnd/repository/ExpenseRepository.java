package com.example.locationBackEnd.repository;

import com.example.locationBackEnd.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    List<Expense> findByDateBetweenOrderByDateDescIdDesc(LocalDate from, LocalDate to);

    @Query("select max(e.mileage) from Expense e where e.carId = :carId")
    Integer maxMileage(@Param("carId") String carId);
}
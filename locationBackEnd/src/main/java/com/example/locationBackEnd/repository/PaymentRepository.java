package com.example.locationBackEnd.repository;

import com.example.locationBackEnd.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByReservationIdOrderByPaidOnDescIdDesc(Long reservationId);
    List<Payment> findByPaidOnBetween(LocalDate from, LocalDate to);

    @Query("select coalesce(sum(p.amount), 0) from Payment p where p.reservationId = :id")
    double paid(@Param("id") Long id);

    @Query("select p.reservationId, sum(p.amount) from Payment p group by p.reservationId")
    List<Object[]> totals();
}
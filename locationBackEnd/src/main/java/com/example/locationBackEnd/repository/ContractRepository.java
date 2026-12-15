package com.example.locationBackEnd.repository;

import com.example.locationBackEnd.entity.Contract;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ContractRepository extends JpaRepository<Contract, Long> {
    Optional<Contract> findByReservationId(Long reservationId);
    Optional<Contract> findByShareToken(String shareToken);
    List<Contract> findByShareTokenStartingWith(String prefix);
}

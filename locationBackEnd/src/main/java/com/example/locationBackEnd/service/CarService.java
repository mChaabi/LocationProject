package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.CarDTO;
import com.example.locationBackEnd.entity.Car;
import com.example.locationBackEnd.mapper.CarMapper;
import com.example.locationBackEnd.repository.CarRepository;
import com.example.locationBackEnd.repository.ReservationRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CarService {

    private final CarRepository carRepository;
    private final CarMapper carMapper;
    private final ReservationRepository reservationRepository;

    // 1. Trouver toutes les voitures
    public List<CarDTO> findAll() {
        return carRepository.findAll()
                .stream()
                .map(carMapper::toDTO)
                .collect(Collectors.toList());
    }

    public CarDTO findById(String id) {
        return carRepository.findById(id).map(carMapper::toDTO)
                .orElseThrow(() -> new EntityNotFoundException("Voiture introuvable"));
    }

    public List<CarDTO> findAvailable(LocalDate debut, LocalDate fin) {
        return carRepository.findByDisponibleTrue().stream()
                .filter(c -> !reservationRepository.existsOverlap(c.getId(), debut, fin))
                .map(carMapper::toDTO)
                .toList();
    }

    // 2. Créer une seule voiture
    public CarDTO create(CarDTO carDTO) {
        Car car = carMapper.toEntity(carDTO);
        Car savedCar = carRepository.save(car);
        return carMapper.toDTO(savedCar);
    }

    public CarDTO update(String id, CarDTO dto) {
        if (!carRepository.existsById(id)) throw new EntityNotFoundException("Voiture introuvable");
        Car car = carMapper.toEntity(dto);
        car.setId(id);
        return carMapper.toDTO(carRepository.save(car));
    }

    // 3. Supprimer une voiture
    public void delete(String id) {
        if (!carRepository.existsById(id)) {
            throw new RuntimeException("Voiture non trouvée avec l'id : " + id);
        }
        carRepository.deleteById(id);
    }

    // 4. Poster beaucoup de voitures d'un coup
    @Transactional // Important : si une voiture échoue, rien n'est enregistré
    public List<CarDTO> saveAll(List<CarDTO> carDTOs) {
        List<Car> cars = carDTOs.stream()
                .map(carMapper::toEntity)
                .collect(Collectors.toList());

        List<Car> savedCars = carRepository.saveAll(cars);

        return savedCars.stream()
                .map(carMapper::toDTO)
                .collect(Collectors.toList());
    }
}

package com.example.backend.yarntype;

import com.example.backend.purchase.YarnPurchaseRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class YarnTypeService {

    private final YarnTypeRepository yarnTypeRepository;
    private final YarnPurchaseRepository purchaseRepository;

    public YarnTypeService(YarnTypeRepository yarnTypeRepository, YarnPurchaseRepository purchaseRepository) {
        this.yarnTypeRepository = yarnTypeRepository;
        this.purchaseRepository = purchaseRepository;
    }

    public List<YarnType> findAll() {
        return yarnTypeRepository.findAll();
    }

    public YarnType findById(Long id) {
        return yarnTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Yarn type not found: " + id));
    }

    public YarnType create(YarnType yarnType) {
        yarnType.setId(null);
        requireUniqueName(yarnType.getName(), null);
        yarnType.setName(yarnType.getName().trim());
        return yarnTypeRepository.save(yarnType);
    }

    public YarnType update(Long id, YarnType update) {
        YarnType existing = findById(id);
        requireUniqueName(update.getName(), id);
        existing.setName(update.getName().trim());
        existing.setDefaultUnit(update.getDefaultUnit());
        existing.setNotes(update.getNotes());
        return yarnTypeRepository.save(existing);
    }

    public void delete(Long id) {
        if (!yarnTypeRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Yarn type not found: " + id);
        }
        if (purchaseRepository.existsByYarnTypeId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete yarn type with existing purchases");
        }
        yarnTypeRepository.deleteById(id);
    }

    private void requireUniqueName(String name, Long allowedId) {
        if (name == null) {
            return;
        }
        Optional<YarnType> clash = yarnTypeRepository.findByNameIgnoreCase(name.trim());
        if (clash.isPresent() && !clash.get().getId().equals(allowedId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A yarn type named '" + name + "' already exists");
        }
    }
}

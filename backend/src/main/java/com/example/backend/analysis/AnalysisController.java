package com.example.backend.analysis;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analysis")
public class AnalysisController {

    private final AnalysisService analysisService;

    public AnalysisController(AnalysisService analysisService) {
        this.analysisService = analysisService;
    }

    /** Totals and price ranges per yarn type, with the cheapest supplier for each. */
    @GetMapping("/yarn-types")
    public List<YarnTypeAnalysis> yarnTypes() {
        return analysisService.yarnTypeAnalysis();
    }

    /** Every supplier that has sold one yarn type, cheapest first. */
    @GetMapping("/yarn-types/{id}/suppliers")
    public List<SupplierPriceStats> suppliersForYarnType(@PathVariable Long id) {
        return analysisService.suppliersFor(id);
    }
}

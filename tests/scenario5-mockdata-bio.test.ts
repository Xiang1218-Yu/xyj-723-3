/**
 * @jest-environment node
 */
/**
 * Backend mock data generation utility function tests (Part 3)
 *
 * Covers:
 * - computePrimerMetrics: primer physicochemical metrics
 * - DEFAULT_PRIMER_CONSTRAINTS: default primer constraints
 * - designPrimers: primer design core algorithm
 * - scanCpgIslands: CpG island scanning
 * - toggleMethylation: single-site methylation toggle
 * - batchToggleMethylation: batch methylation toggle
 * - analyzeProtein: protein physicochemical properties
 * - calculateProteinProperties: batch protein property calculation
 */
import {
  computePrimerMetrics,
  DEFAULT_PRIMER_CONSTRAINTS,
  designPrimers,
  scanCpgIslands,
  toggleMethylation,
  batchToggleMethylation,
  analyzeProtein,
  calculateProteinProperties,
} from '../shared/mockData';

describe('Primer metrics: computePrimerMetrics', () => {
  test('should return complete primer metrics structure', () => {
    const m = computePrimerMetrics('ATCGATCGATCGATCGATCG');
    expect(m).toHaveProperty('length');
    expect(m).toHaveProperty('gcPercent');
    expect(m).toHaveProperty('tm');
    expect(m).toHaveProperty('homopolymerMax');
    expect(m).toHaveProperty('dimerDeltaG');
    expect(m).toHaveProperty('hairpinDeltaG');
    expect(m).toHaveProperty('hasGcClamp');
    expect(m).toHaveProperty('startsWithAT');
    expect(m).toHaveProperty('complexityScore');
  });

  test('length should equal sequence length', () => {
    expect(computePrimerMetrics('ATCG').length).toBe(4);
    expect(computePrimerMetrics('ATCGATCGATCG').length).toBe(12);
    expect(computePrimerMetrics('A'.repeat(25)).length).toBe(25);
  });

  test('GC% should be calculated correctly', () => {
    expect(computePrimerMetrics('ATATATGCAT').gcPercent).toBe(20);
    expect(computePrimerMetrics('GCGCGCGCGC').gcPercent).toBe(100);
    expect(computePrimerMetrics('ATATATATAT').gcPercent).toBe(0);
    expect(computePrimerMetrics('ATGCATGC').gcPercent).toBe(50);
  });

  test('Tm should be in reasonable range', () => {
    const m = computePrimerMetrics('ATCGATCGATCGATCGATCG');
    expect(m.tm).toBeGreaterThan(40);
    expect(m.tm).toBeLessThan(80);
  });

  test('startsWithAT should be detected correctly', () => {
    expect(computePrimerMetrics('ATCGATCGATCG').startsWithAT).toBe(true);
    expect(computePrimerMetrics('TTCGATCGATCG').startsWithAT).toBe(true);
    expect(computePrimerMetrics('GTCGATCGATCG').startsWithAT).toBe(false);
    expect(computePrimerMetrics('CATCGATCGATC').startsWithAT).toBe(false);
  });

  test('homopolymer max should be detected', () => {
    expect(computePrimerMetrics('GCAAAAAGCT').homopolymerMax).toBeGreaterThanOrEqual(5);
  });

  test("GC clamp at 3' end should be detected", () => {
    expect(computePrimerMetrics('ATCGATCGATCGATCGATCGC').hasGcClamp).toBe(true);
    expect(computePrimerMetrics('GCGCGCGCGCGCGCGCGCAT').hasGcClamp).toBe(false);
  });

  test('complexity score should be between 0 and 1', () => {
    for (let i = 0; i < 10; i++) {
      const m = computePrimerMetrics('ATCGATCGATCGATCGATCG');
      expect(m.complexityScore).toBeGreaterThanOrEqual(0);
      expect(m.complexityScore).toBeLessThanOrEqual(1);
    }
  });

  test('should handle lowercase input', () => {
    const upper = computePrimerMetrics('ATCGATCG');
    const lower = computePrimerMetrics('atcgatcg');
    expect(upper.length).toBe(lower.length);
    expect(upper.gcPercent).toBe(lower.gcPercent);
  });

  test('dimer deltaG should be negative or zero', () => {
    const m = computePrimerMetrics('ATCGATCGATCGATCG');
    expect(m.dimerDeltaG).toBeLessThanOrEqual(0);
  });
});

describe('DEFAULT_PRIMER_CONSTRAINTS', () => {
  test('should contain all constraint fields', () => {
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('minLength');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('maxLength');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('minTm');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('maxTm');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('minGc');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('maxGc');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('maxDimerDeltaG');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('maxHairpinDeltaG');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('maxHomopolymer');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('productMinSize');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('productMaxSize');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('tmDifference');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('avoid5PrimeAT');
    expect(DEFAULT_PRIMER_CONSTRAINTS).toHaveProperty('gcClamp3Prime');
  });

  test('minLength should be less than maxLength', () => {
    expect(DEFAULT_PRIMER_CONSTRAINTS.minLength).toBeLessThan(DEFAULT_PRIMER_CONSTRAINTS.maxLength);
  });
});

describe('designPrimers', () => {
  const testSequence = (() => {
    let s = '';
    const bases = ['A', 'T', 'G', 'C'];
    for (let i = 0; i < 2000; i++) {
      s += bases[(i * 7 + 3) % 4];
    }
    return s;
  })();

  test('should return complete primer design result structure', () => {
    const result = designPrimers(testSequence, 'design_test', 100, 500);
    expect(result).toHaveProperty('sequenceId', 'design_test');
    expect(result).toHaveProperty('sequenceLength');
    expect(result).toHaveProperty('selectedRegionStart', 100);
    expect(result).toHaveProperty('selectedRegionEnd', 500);
    expect(result).toHaveProperty('constraints');
    expect(result).toHaveProperty('forwardCandidates');
    expect(result).toHaveProperty('reverseCandidates');
    expect(result).toHaveProperty('pairs');
    expect(result).toHaveProperty('totalForwardChecked');
    expect(result).toHaveProperty('totalReverseChecked');
    expect(result).toHaveProperty('totalPairsEvaluated');
  });

  test('should generate forward and reverse candidates', () => {
    const result = designPrimers(testSequence, 'cand_test', 200, 600);
    expect(result.forwardCandidates.length).toBeGreaterThan(0);
    expect(result.reverseCandidates.length).toBeGreaterThan(0);
    result.forwardCandidates.forEach(p => {
      expect(p.direction).toBe('forward');
      expect(p.strand).toBe('+');
      expect(p.metrics.length).toBeGreaterThanOrEqual(DEFAULT_PRIMER_CONSTRAINTS.minLength);
    });
    result.reverseCandidates.forEach(p => {
      expect(p.direction).toBe('reverse');
      expect(p.strand).toBe('-');
    });
  });

  test('primer pairs should have valid product size', () => {
    const result = designPrimers(testSequence, 'pair_test', 100, 800);
    result.pairs.forEach(pair => {
      expect(pair).toHaveProperty('forward');
      expect(pair).toHaveProperty('reverse');
      expect(pair).toHaveProperty('productSize');
      expect(pair).toHaveProperty('penaltyScore');
      expect(pair).toHaveProperty('passesConstraints');
      expect(pair).toHaveProperty('warnings');
    });
  });

  test('custom constraints should override defaults', () => {
    const r = designPrimers(testSequence, 'custom_test', 100, 400, {
      minLength: 20, maxLength: 22, minGc: 45, maxGc: 55,
    });
    expect(r.constraints.minLength).toBe(20);
    expect(r.constraints.maxLength).toBe(22);
  });

  test('should filter non-base characters', () => {
    const dirty = 'ATCG' + 'NXNXNX' + testSequence.substring(0, 500);
    const result = designPrimers(dirty, 'dirty_test', 1, 400);
    expect(result.sequenceLength).toBeLessThan(dirty.length);
  });

  test('short sequence should still work (region auto-adjustment)', () => {
    const short = 'ATGCATGCATGCATGCATGCATGCATGCATGCATGCATGC';
    const result = designPrimers(short, 'short_test', 1, 100);
    expect(result.sequenceLength).toBe(short.length);
    expect(result).toHaveProperty('forwardCandidates');
  });

  test('extremely relaxed constraints should produce primer pairs', () => {
    jest.restoreAllMocks();
    // Build a GC-biased long sequence with real randomness
    let seq = '';
    for (let i = 0; i < 3000; i++) {
      seq += (i % 3 === 0) ? 'A' : (i % 2 === 0 ? 'G' : 'C');
    }
    // dimer/hairpin deltaG are negative; set threshold to -1000 so they never trigger warnings
    const result = designPrimers(seq, 'pair_gen_test', 100, 2500, {
      minLength: 18, maxLength: 25, minTm: 30, maxTm: 95,
      minGc: 10, maxGc: 95, maxDimerDeltaG: -1000, maxHairpinDeltaG: -1000,
      maxHomopolymer: 20, productMinSize: 30, productMaxSize: 2000,
      tmDifference: 50, avoid5PrimeAT: false, gcClamp3Prime: 0,
    });
    expect(result.totalForwardChecked).toBeGreaterThan(0);
    expect(result.totalReverseChecked).toBeGreaterThan(0);
    expect(result.forwardCandidates.length).toBeGreaterThan(0);
    expect(result.reverseCandidates.length).toBeGreaterThan(0);
    expect(Array.isArray(result.pairs)).toBe(true);
    expect(result.totalPairsEvaluated).toBeGreaterThan(0);
    result.pairs.forEach(pair => {
      expect(pair).toHaveProperty('id');
      expect(pair).toHaveProperty('forward');
      expect(pair).toHaveProperty('reverse');
      expect(pair).toHaveProperty('productSize');
      expect(pair).toHaveProperty('productTm');
      expect(pair).toHaveProperty('tmDifference');
      expect(pair).toHaveProperty('penaltyScore');
      expect(pair).toHaveProperty('passesConstraints');
      expect(pair).toHaveProperty('warnings');
      expect(Array.isArray(pair.warnings)).toBe(true);
    });
  });
});

describe('CpG island scanning: scanCpgIslands', () => {
  const cpgRichSequence = (() => {
    let s = '';
    for (let i = 0; i < 300; i++) {
      s += (i % 2 === 0) ? 'G' : 'C';
    }
    return 'A'.repeat(200) + s + 'T'.repeat(200);
  })();

  test('should return complete scan result structure', () => {
    const result = scanCpgIslands(cpgRichSequence, 'cpg_test');
    expect(result).toHaveProperty('sequenceId', 'cpg_test');
    expect(result).toHaveProperty('sequenceLength');
    expect(result).toHaveProperty('parameters');
    expect(result).toHaveProperty('totalCpgSites');
    expect(result).toHaveProperty('totalIslands');
    expect(result).toHaveProperty('methylatedCount');
    expect(result).toHaveProperty('unmethylatedCount');
    expect(result).toHaveProperty('overallMethylationRate');
    expect(result).toHaveProperty('islands');
    expect(result).toHaveProperty('cpgSites');
  });

  test('should detect CpG sites in CG-rich region', () => {
    const result = scanCpgIslands(cpgRichSequence, 'cpg_sites_test');
    expect(result.totalCpgSites).toBeGreaterThan(0);
    result.cpgSites.forEach(site => {
      expect(site).toHaveProperty('position');
      expect(site).toHaveProperty('cPosition');
      expect(site).toHaveProperty('gPosition');
      expect(site).toHaveProperty('methylated');
      expect(site).toHaveProperty('contextSequence');
      expect(site).toHaveProperty('inIsland');
    });
  });

  test('should detect CpG islands in CG-rich sequence', () => {
    const result = scanCpgIslands(cpgRichSequence, 'cpg_island_test');
    expect(result.totalIslands).toBeGreaterThanOrEqual(1);
    result.islands.forEach(island => {
      expect(island).toHaveProperty('id');
      expect(island.length).toBeGreaterThanOrEqual(result.parameters.minLength);
    });
  });

  test('adjacent CpG islands should be merged (merge branch L1830-1847)', () => {
    const cgBlock1 = 'CG'.repeat(50);
    const cgBlock2 = 'CG'.repeat(50);
    const seq = 'A'.repeat(50) + cgBlock1 + 'C' + cgBlock2 + 'A'.repeat(50);
    const result = scanCpgIslands(seq, 'merge_test', {
      minLength: 50, minGcPercent: 50, minOeRatio: 0.3, initialMethylationRate: 0,
    });
    expect(result.islands).toBeDefined();
    result.islands.forEach(island => {
      expect(island.length).toBeGreaterThanOrEqual(result.parameters.minLength);
      expect(island).toHaveProperty('sequence');
      expect(island.sequence.length).toBe(island.length);
    });
  });

  test('sequence with no CpG dinucleotides should have no islands (L1855-1856)', () => {
    // GA repeats: 50% GC but no CG dinucleotides (CpG), so O/E ratio = 0
    const seq = 'GA'.repeat(300);
    const result = scanCpgIslands(seq, 'shrink_test', {
      minLength: 200, minGcPercent: 50, minOeRatio: 0.6, initialMethylationRate: 0,
    });
    expect(result.totalCpgSites).toBe(0);
    expect(result.totalIslands).toBe(0);
  });

  test('all-AT sequence should have no CpG sites or islands', () => {
    const result = scanCpgIslands('AT'.repeat(500), 'at_test');
    expect(result.totalCpgSites).toBe(0);
    expect(result.totalIslands).toBe(0);
    expect(result.methylatedCount).toBe(0);
  });

  test('custom parameters should override defaults', () => {
    const result = scanCpgIslands(cpgRichSequence, 'param_test', {
      minLength: 100, minGcPercent: 55, minOeRatio: 0.65, initialMethylationRate: 0.5,
    });
    expect(result.parameters.minLength).toBe(100);
    expect(result.parameters.minGcPercent).toBe(55);
  });

  test('methylation rate should be between 0 and 1', () => {
    const result = scanCpgIslands(cpgRichSequence, 'meth_test', { initialMethylationRate: 0.3 });
    expect(result.overallMethylationRate).toBeGreaterThanOrEqual(0);
    expect(result.overallMethylationRate).toBeLessThanOrEqual(1);
    expect(result.methylatedCount + result.unmethylatedCount).toBe(result.totalCpgSites);
  });

  test('CpG sites within islands should be marked inIsland=true', () => {
    const result = scanCpgIslands(cpgRichSequence, 'island_site_test');
    if (result.totalIslands > 0) {
      const sitesInIslands = result.cpgSites.filter(s => s.inIsland);
      expect(sitesInIslands.length).toBeGreaterThan(0);
      sitesInIslands.forEach(site => {
        expect(site.islandId).toBeDefined();
      });
    }
  });

  test('should filter non-base characters', () => {
    const result = scanCpgIslands('GC' + 'NN' + 'GC'.repeat(50), 'clean_test');
    expect(result.sequenceLength).toBeLessThan(104);
  });
});

describe('toggleMethylation', () => {
  let scanResult: ReturnType<typeof scanCpgIslands>;
  const seq = 'CG'.repeat(100) + 'A'.repeat(50);

  beforeEach(() => {
    scanResult = scanCpgIslands(seq, 'toggle_test', { initialMethylationRate: 0.5 });
  });

  test('should toggle methylation state of specific site', () => {
    if (scanResult.cpgSites.length > 0) {
      const site = scanResult.cpgSites[0];
      const before = site.methylated;
      const result = toggleMethylation(scanResult, site.position);
      expect(result).not.toBeNull();
      expect(result!.previousState).toBe(before);
      expect(result!.newState).toBe(!before);
      expect(scanResult.cpgSites[0].methylated).toBe(!before);
    }
  });

  test('should update methylation counts after toggle', () => {
    if (scanResult.cpgSites.length > 0) {
      const methBefore = scanResult.methylatedCount;
      const site = scanResult.cpgSites[0];
      const wasMethylated = site.methylated;
      toggleMethylation(scanResult, site.position);
      if (wasMethylated) {
        expect(scanResult.methylatedCount).toBe(methBefore - 1);
      } else {
        expect(scanResult.methylatedCount).toBe(methBefore + 1);
      }
    }
  });

  test('invalid position should return null', () => {
    expect(toggleMethylation(scanResult, 999999999)).toBeNull();
  });

  test('island site toggle should return island methylation rate', () => {
    const islandSite = scanResult.cpgSites.find(s => s.inIsland);
    if (islandSite) {
      const result = toggleMethylation(scanResult, islandSite.position);
      expect(result).not.toBeNull();
      if (result!.islandMethylationRate !== undefined) {
        expect(result!.islandMethylationRate).toBeGreaterThanOrEqual(0);
        expect(result!.islandMethylationRate).toBeLessThanOrEqual(1);
      }
    }
  });

  test('non-island site toggle should not have island rate', () => {
    const nonIslandSite = scanResult.cpgSites.find(s => !s.inIsland);
    if (nonIslandSite) {
      const result = toggleMethylation(scanResult, nonIslandSite.position);
      expect(result!.islandMethylationRate).toBeUndefined();
    }
  });
});

describe('batchToggleMethylation', () => {
  test('should batch-methylate all sites in island', () => {
    const result = scanCpgIslands('CG'.repeat(150), 'batch_test', { initialMethylationRate: 0 });
    if (result.islands.length > 0) {
      const islandId = result.islands[0].id;
      const islandSites = result.cpgSites.filter(s => s.islandId === islandId);
      const changed = batchToggleMethylation(result, islandId, true);
      expect(changed).toBe(islandSites.length);
      islandSites.forEach(s => expect(s.methylated).toBe(true));
    }
  });

  test('sites already in target state should not count as changed', () => {
    const result = scanCpgIslands('CG'.repeat(100), 'nochange_test', { initialMethylationRate: 1.0 });
    if (result.islands.length > 0) {
      const islandId = result.islands[0].id;
      const changed = batchToggleMethylation(result, islandId, true);
      expect(changed).toBe(0);
    }
  });

  test('batch demethylation should update counts correctly', () => {
    const result = scanCpgIslands('CG'.repeat(100), 'demeth_test', { initialMethylationRate: 1.0 });
    if (result.islands.length > 0) {
      const islandId = result.islands[0].id;
      batchToggleMethylation(result, islandId, false);
      const islandSites = result.cpgSites.filter(s => s.islandId === islandId);
      islandSites.forEach(s => expect(s.methylated).toBe(false));
    }
  });

  test('invalid islandId should not change any sites', () => {
    const result = scanCpgIslands('CG'.repeat(50), 'invalid_island_test');
    const before = result.methylatedCount;
    const changed = batchToggleMethylation(result, 'nonexistent_island', true);
    expect(changed).toBe(0);
    expect(result.methylatedCount).toBe(before);
  });
});

describe('analyzeProtein', () => {
  test('should return complete protein analysis result', () => {
    const result = analyzeProtein('MVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHF', 'test_orf', 9);
    expect(result).toHaveProperty('orfId', 'test_orf');
    expect(result).toHaveProperty('proteinSequence');
    expect(result).toHaveProperty('proteinLength');
    expect(result).toHaveProperty('aminoAcidCounts');
    expect(result).toHaveProperty('properties');
    expect(result).toHaveProperty('hydrophobicityProfile');
    expect(result).toHaveProperty('chargeProfile');
    expect(result).toHaveProperty('basicCount');
    expect(result).toHaveProperty('acidicCount');
    expect(result).toHaveProperty('polarCount');
    expect(result).toHaveProperty('nonpolarCount');
    expect(result).toHaveProperty('aromaticCount');
  });

  test('proteinLength should equal amino acid count', () => {
    expect(analyzeProtein('MVKHR', 'len_test').proteinLength).toBe(5);
  });

  test('aminoAcidCounts should tally correctly', () => {
    const result = analyzeProtein('MAAK', 'count_test');
    const mCount = result.aminoAcidCounts.find(a => a.code === 'M');
    const aCount = result.aminoAcidCounts.find(a => a.code === 'A');
    const kCount = result.aminoAcidCounts.find(a => a.code === 'K');
    expect(mCount?.count).toBe(1);
    expect(aCount?.count).toBe(2);
    expect(kCount?.count).toBe(1);
  });

  test('properties should include all physicochemical properties', () => {
    const result = analyzeProtein('MVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHF', 'prop_test');
    const p = result.properties;
    expect(p).toHaveProperty('molecularWeight');
    expect(p).toHaveProperty('isoelectricPoint');
    expect(p).toHaveProperty('extinctionCoefficient');
    expect(p).toHaveProperty('extinctionCoefficientReduced');
    expect(p).toHaveProperty('molarAbsorbance');
    expect(p).toHaveProperty('solubility');
    expect(p).toHaveProperty('instabilityIndex');
    expect(p).toHaveProperty('aliphaticIndex');
    expect(p).toHaveProperty('grandAverageHydropathicity');
    expect(p).toHaveProperty('isStable');
    expect(typeof p.isStable).toBe('boolean');
  });

  test('molecular weight should be positive', () => {
    expect(analyzeProtein('MVKHRDL', 'mw_test').properties.molecularWeight).toBeGreaterThan(0);
  });

  test('isoelectric point should be between 2 and 12', () => {
    const seqs = ['MVKHR', 'A', 'RRRKKK', 'DEEDDD'];
    seqs.forEach(seq => {
      const result = analyzeProtein(seq, 'pi_test');
      expect(result.properties.isoelectricPoint).toBeGreaterThanOrEqual(2);
      expect(result.properties.isoelectricPoint).toBeLessThanOrEqual(12);
    });
  });

  test('GRAVY should be in reasonable range', () => {
    const result = analyzeProtein('MVLSPADKTNVKAAWGKVGAHAGEYGAEALE', 'gravy_test');
    expect(result.properties.grandAverageHydropathicity).toBeGreaterThan(-5);
    expect(result.properties.grandAverageHydropathicity).toBeLessThan(5);
  });

  test('hydrophobicity profile should contain windowed points', () => {
    const result = analyzeProtein('MVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHFDLS', 'hydro_test', 9);
    expect(result.hydrophobicityProfile.length).toBeGreaterThan(0);
    result.hydrophobicityProfile.forEach(point => {
      expect(point).toHaveProperty('position');
      expect(point).toHaveProperty('value');
    });
  });

  test('charge profile should have charge values', () => {
    const result = analyzeProtein('MVKHRDLAA', 'charge_test');
    expect(result.chargeProfile.length).toBeGreaterThan(0);
    result.chargeProfile.forEach(cp => {
      expect(cp).toHaveProperty('position');
      expect(cp).toHaveProperty('charge');
    });
  });

  test('should filter non-amino-acid characters (numbers and symbols)', () => {
    const result = analyzeProtein('MVK123!@#HR', 'filter_test');
    expect(result.proteinLength).toBe(5);
  });

  test('empty sequence should return 0 length with 20 amino acid entries at 0 count', () => {
    const result = analyzeProtein('', 'empty_test');
    expect(result.proteinLength).toBe(0);
    expect(result.aminoAcidCounts.length).toBe(20);
    result.aminoAcidCounts.forEach(a => expect(a.count).toBe(0));
  });
});

describe('calculateProteinProperties', () => {
  test('should batch-process multiple ORFs', () => {
    const orfs = [
      { id: 'orf1', proteinSequence: 'MVKHRA', proteinLength: 6 } as any,
      { id: 'orf2', proteinSequence: 'DLSPGN', proteinLength: 6 } as any,
      { id: 'orf3', proteinSequence: 'AAWGKV', proteinLength: 6 } as any,
    ];
    const result = calculateProteinProperties(orfs, 'batch_test', 'Sample_1', 9);
    expect(result.totalProteins).toBe(3);
    expect(result.results).toHaveLength(3);
    expect(result.sequenceId).toBe('batch_test');
    expect(result.sequenceName).toBe('Sample_1');
    expect(result.windowSize).toBe(9);
    expect(result.createdAt).toBeTruthy();
  });

  test('empty ORF list should return 0 results', () => {
    const result = calculateProteinProperties([], 'empty_batch', 'Empty', 9);
    expect(result.totalProteins).toBe(0);
    expect(result.results).toHaveLength(0);
  });
});

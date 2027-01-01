(function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var MAX_HISTORY = 200;

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function numberOf(value) {
    if (value === null || value === undefined || value === "") return null;
    var parsed = typeof value === "number" ? value : Number(String(value).trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }

  function round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function invalid(calculator, inputs, errors, missing) {
    return {
      ok: false,
      engine: "NUBENTA Calculation Engine",
      engineVersion: VERSION,
      calculator: calculator,
      inputs: clone(inputs || {}),
      outputs: null,
      formulas: [],
      warnings: [],
      assumptions: [],
      errors: errors || [],
      missingInputs: missing || [],
      computedAt: new Date().toISOString()
    };
  }

  function validate(calculator, inputs, specs) {
    var errors = [];
    var missing = [];
    var values = {};
    Object.keys(specs).forEach(function (key) {
      var spec = specs[key];
      var raw = inputs ? inputs[key] : undefined;
      if (raw === "" || raw === null || raw === undefined) {
        if (spec.required !== false) missing.push(spec.label || key);
        else values[key] = spec.defaultValue === undefined ? 0 : spec.defaultValue;
        return;
      }
      var value = numberOf(raw);
      if (value === null) {
        errors.push((spec.label || key) + " debe ser un número válido.");
        return;
      }
      if (spec.min !== undefined && value < spec.min) errors.push((spec.label || key) + " no puede ser menor que " + spec.min + ".");
      if (spec.max !== undefined && value > spec.max) errors.push((spec.label || key) + " no puede superar " + spec.max + ".");
      if (spec.integer && !Number.isInteger(value)) errors.push((spec.label || key) + " debe ser un número entero.");
      values[key] = value;
    });
    if (errors.length || missing.length) return invalid(calculator, inputs, errors, missing);
    return { ok: true, values: values };
  }

  function result(calculator, inputs, outputs, formulas, warnings, assumptions, metadata) {
    var meta = metadata || {};
    return {
      ok: true,
      engine: "NUBENTA Calculation Engine",
      engineVersion: VERSION,
      calculator: calculator,
      inputs: clone(inputs || {}),
      outputs: clone(outputs || {}),
      formulas: clone(formulas || []),
      warnings: clone(warnings || []),
      assumptions: clone(assumptions || []),
      errors: [],
      missingInputs: [],
      currency: meta.currency || (inputs && inputs.currency) || "ARS",
      period: meta.period || (inputs && inputs.period) || null,
      sourceReferences: clone(meta.sourceReferences || []),
      computedAt: new Date().toISOString()
    };
  }

  function breakEven(inputs) {
    var checked = validate("punto-equilibrio", inputs, {
      fixedCosts: { label: "Costos fijos", min: 0 },
      variableCostPerUnit: { label: "Costo variable unitario", min: 0 },
      sellingPricePerUnit: { label: "Precio de venta unitario", min: 0 }
    });
    if (!checked.ok) return checked;
    var v = checked.values;
    var contribution = v.sellingPricePerUnit - v.variableCostPerUnit;
    if (contribution <= 0) return invalid("punto-equilibrio", inputs, ["El precio de venta debe ser mayor que el costo variable unitario."], []);
    var exactUnits = v.fixedCosts / contribution;
    var units = Math.ceil(exactUnits);
    var revenue = units * v.sellingPricePerUnit;
    return result("punto-equilibrio", inputs, {
      contributionPerUnit: contribution,
      contributionMarginPercent: v.sellingPricePerUnit ? contribution / v.sellingPricePerUnit * 100 : null,
      exactUnits: exactUnits,
      unitsAtBreakEven: units,
      revenueAtBreakEven: revenue,
      totalVariableCostAtBreakEven: units * v.variableCostPerUnit,
      fixedCosts: v.fixedCosts
    }, [
      { label: "Margen de contribución unitario", expression: "Precio de venta unitario − costo variable unitario", substitution: v.sellingPricePerUnit + " − " + v.variableCostPerUnit, value: contribution },
      { label: "Unidades de equilibrio exactas", expression: "Costos fijos ÷ margen de contribución unitario", substitution: v.fixedCosts + " ÷ " + contribution, value: exactUnits },
      { label: "Unidades enteras a vender", expression: "Redondeo hacia arriba de las unidades exactas", substitution: "ceil(" + exactUnits + ")", value: units },
      { label: "Facturación de equilibrio", expression: "Unidades enteras × precio unitario", substitution: units + " × " + v.sellingPricePerUnit, value: revenue }
    ], [], ["Se utiliza un único producto o una mezcla con margen de contribución unitario representativo.", "No se incorporan cambios de precio, capacidad, impuestos sobre ventas ni variaciones de costos por volumen."], { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function npvAtRate(cashFlows, rate) {
    return cashFlows.reduce(function (total, flow, index) {
      return total + flow / Math.pow(1 + rate, index);
    }, 0);
  }

  function conventionalIrr(cashFlows) {
    var signs = cashFlows.filter(function (flow) { return flow !== 0; }).map(function (flow) { return flow > 0 ? 1 : -1; });
    var signChanges = 0;
    for (var i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) signChanges++;
    if (signChanges !== 1 || cashFlows[0] >= 0) return { value: null, reason: "Los flujos tienen más de un cambio de signo o no representan una inversión inicial negativa; la TIR puede ser múltiple o no estar definida." };
    var low = -0.9999;
    var high = 1;
    var lowValue = npvAtRate(cashFlows, low);
    var highValue = npvAtRate(cashFlows, high);
    var guard = 0;
    while (highValue > 0 && high < 1000000 && guard < 80) {
      high = high * 2 + 1;
      highValue = npvAtRate(cashFlows, high);
      guard++;
    }
    if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) {
      return { value: null, reason: "No se encontró una TIR dentro del rango numérico verificado." };
    }
    for (var j = 0; j < 180; j++) {
      var mid = (low + high) / 2;
      var value = npvAtRate(cashFlows, mid);
      if (Math.abs(value) < 1e-10) return { value: mid, reason: null };
      if (value > 0) low = mid;
      else high = mid;
    }
    return { value: (low + high) / 2, reason: null };
  }

  function simplePayback(initialInvestment, flows) {
    var accumulated = -initialInvestment;
    for (var i = 0; i < flows.length; i++) {
      var before = accumulated;
      accumulated += flows[i];
      if (accumulated >= 0 && flows[i] > 0) {
        return i + (-before / flows[i]);
      }
    }
    return null;
  }

  function projectEvaluation(inputs) {
    var base = validate("analisis-proyectos", inputs, {
      initialInvestment: { label: "Inversión inicial", min: 0.0000001 },
      discountRatePercent: { label: "Tasa de descuento anual", min: -99.99, max: 100000 }
    });
    if (!base.ok) return base;
    if (!Array.isArray(inputs.cashFlows) || inputs.cashFlows.length < 1 || inputs.cashFlows.length > 80) {
      return invalid("analisis-proyectos", inputs, ["Ingresá entre 1 y 80 flujos de fondos anuales."], []);
    }
    var flows = [];
    for (var i = 0; i < inputs.cashFlows.length; i++) {
      var flow = numberOf(inputs.cashFlows[i]);
      if (flow === null) return invalid("analisis-proyectos", inputs, ["El flujo del período " + (i + 1) + " debe ser un número válido."], []);
      flows.push(flow);
    }
    var rate = base.values.discountRatePercent / 100;
    if (rate <= -1) return invalid("analisis-proyectos", inputs, ["La tasa de descuento debe ser mayor que -100%."], []);
    var cashFlows = [-base.values.initialInvestment].concat(flows);
    var npv = npvAtRate(cashFlows, rate);
    var irr = conventionalIrr(cashFlows);
    var payback = simplePayback(base.values.initialInvestment, flows);
    var warnings = [];
    if (irr.reason) warnings.push(irr.reason);
    if (payback === null) warnings.push("La inversión no se recupera con los flujos ingresados dentro del horizonte analizado.");
    if (flows.some(function (value) { return value < 0; })) warnings.push("Hay flujos negativos posteriores a la inversión inicial; interpretá la TIR con especial cuidado.");
    return result("analisis-proyectos", inputs, {
      netPresentValue: npv,
      internalRateOfReturnPercent: irr.value === null ? null : irr.value * 100,
      simplePaybackYears: payback,
      totalNominalInflows: flows.reduce(function (sum, value) { return sum + value; }, 0),
      netNominalCashFlow: cashFlows.reduce(function (sum, value) { return sum + value; }, 0),
      cashFlows: cashFlows
    }, [
      { label: "Valor actual neto (VAN)", expression: "Σ [flujo del período t ÷ (1 + tasa)^t] − inversión inicial", substitution: "Tasa anual " + (rate * 100) + "%; períodos " + flows.length, value: npv },
      { label: "Tasa interna de retorno (TIR)", expression: "Tasa que hace VAN = 0", substitution: "Búsqueda numérica por bisección, solo para flujo convencional con una única raíz", value: irr.value === null ? "No determinada" : irr.value * 100 },
      { label: "Período de recupero simple", expression: "Primer período en que los flujos acumulados cubren la inversión", substitution: "Flujos no descontados", value: payback === null ? "No se recupera en el horizonte" : payback }
    ], warnings, ["Se consideran períodos anuales y flujos al cierre de cada período.", "El VAN usa la tasa anual ingresada; no incorpora inflación, impuestos, financiación ni valor residual salvo que se incluyan en los flujos.", "El recupero simple no descuenta el valor del dinero en el tiempo."], { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function straightLineDepreciation(inputs) {
    var checked = validate("depreciacion-lineal", inputs, {
      acquisitionCost: { label: "Costo de adquisición", min: 0.0000001 },
      residualValue: { label: "Valor residual", min: 0 },
      usefulLifeYears: { label: "Vida útil en años", min: 1, max: 100, integer: true }
    });
    if (!checked.ok) return checked;
    var v = checked.values;
    if (v.residualValue > v.acquisitionCost) return invalid("depreciacion-lineal", inputs, ["El valor residual no puede superar el costo de adquisición."], []);
    var depreciable = v.acquisitionCost - v.residualValue;
    var annual = depreciable / v.usefulLifeYears;
    var schedule = [];
    for (var year = 1; year <= v.usefulLifeYears; year++) {
      var accumulated = Math.min(depreciable, annual * year);
      schedule.push({
        year: year,
        annualDepreciation: round2(year === v.usefulLifeYears ? depreciable - annual * (year - 1) : annual),
        accumulatedDepreciation: round2(accumulated),
        netBookValue: round2(v.acquisitionCost - accumulated)
      });
    }
    return result("depreciacion-lineal", inputs, {
      depreciableAmount: depreciable,
      annualDepreciation: annual,
      monthlyDepreciation: annual / 12,
      finalBookValue: v.residualValue,
      schedule: schedule
    }, [
      { label: "Importe depreciable", expression: "Costo de adquisición − valor residual", substitution: v.acquisitionCost + " − " + v.residualValue, value: depreciable },
      { label: "Depreciación anual", expression: "Importe depreciable ÷ vida útil", substitution: depreciable + " ÷ " + v.usefulLifeYears, value: annual },
      { label: "Depreciación mensual", expression: "Depreciación anual ÷ 12", substitution: annual + " ÷ 12", value: annual / 12 }
    ], [], ["Método lineal.", "Se calcula un ejercicio completo por año; no se prorratea por fecha de alta o baja.", "Vida útil, valor residual, método y tratamiento fiscal deben validarse según el tipo de activo y las normas aplicables."], { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function loanAmortization(inputs) {
    var checked = validate("amortizacion-prestamos", inputs, {
      principal: { label: "Capital solicitado", min: 0.0000001 },
      nominalAnnualRatePercent: { label: "Tasa nominal anual", min: 0, max: 100000 },
      termMonths: { label: "Plazo en meses", min: 1, max: 600, integer: true }
    });
    if (!checked.ok) return checked;
    var system = inputs.system || "french";
    if (system !== "french" && system !== "german") return invalid("amortizacion-prestamos", inputs, ["Seleccioná el sistema francés o alemán."], []);
    var principal = checked.values.principal;
    var months = checked.values.termMonths;
    var monthlyRate = checked.values.nominalAnnualRatePercent / 100 / 12;
    var fixedPayment = monthlyRate === 0 ? principal / months : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    var balance = round2(principal);
    var rows = [];
    var totalInterest = 0;
    var totalPaid = 0;
    for (var month = 1; month <= months; month++) {
      var opening = balance;
      var interest = round2(opening * monthlyRate);
      var amortization = system === "french" ? round2(fixedPayment) - interest : round2(principal / months);
      if (month === months || amortization > opening) amortization = opening;
      var payment = round2(amortization + interest);
      var closing = round2(Math.max(0, opening - amortization));
      rows.push({
        installment: month,
        openingBalance: opening,
        payment: payment,
        principal: amortization,
        interest: interest,
        closingBalance: closing
      });
      totalInterest += interest;
      totalPaid += payment;
      balance = closing;
    }
    return result("amortizacion-prestamos", inputs, {
      monthlyRatePercent: monthlyRate * 100,
      firstInstallment: rows[0].payment,
      lastInstallment: rows[rows.length - 1].payment,
      totalPrincipal: rows.reduce(function (sum, row) { return sum + row.principal; }, 0),
      totalInterest: round2(totalInterest),
      totalPaid: round2(totalPaid),
      schedule: rows
    }, [
      { label: "Tasa periódica mensual", expression: "TNA ÷ 12", substitution: checked.values.nominalAnnualRatePercent + "% ÷ 12", value: monthlyRate * 100 + "%" },
      { label: "Cuota francesa teórica", expression: "Capital × i ÷ [1 − (1 + i)^−n]", substitution: principal + " × " + monthlyRate + " ÷ [1 − (1 + " + monthlyRate + ")^−" + months + "]", value: system === "french" ? fixedPayment : "No aplica al sistema alemán" },
      { label: "Amortización alemana", expression: "Capital ÷ cantidad de cuotas", substitution: principal + " ÷ " + months, value: system === "german" ? principal / months : "No aplica al sistema francés" }
    ], ["El cálculo no incluye seguros, comisiones, impuestos, gastos administrativos, indexación ni condiciones particulares del contrato."], ["Se interpreta la tasa informada como TNA nominal anual y se divide por 12; no se convierte desde TEA.", "Los importes de cada cuota se redondean a centavos y la última amortización se ajusta al saldo pendiente."], { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function vatBalance(inputs) {
    var checked = validate("saldo-iva-informado", inputs, {
      vatDebit: { label: "Débito fiscal", min: 0 },
      vatCredit: { label: "Crédito fiscal", min: 0 },
      withholdings: { label: "Retenciones computables", required: false, min: 0, defaultValue: 0 },
      perceptions: { label: "Percepciones computables", required: false, min: 0, defaultValue: 0 }
    });
    if (!checked.ok) return checked;
    var v = checked.values;
    var balance = v.vatDebit - v.vatCredit - v.withholdings - v.perceptions;
    return result("saldo-iva-informado", inputs, {
      netBalance: balance,
      amountToPay: Math.max(0, balance),
      balanceInFavor: Math.max(0, -balance),
      debit: v.vatDebit,
      credit: v.vatCredit,
      withholdings: v.withholdings,
      perceptions: v.perceptions
    }, [
      { label: "Saldo técnico y pagos a cuenta", expression: "Débito fiscal − crédito fiscal − retenciones computables − percepciones computables", substitution: v.vatDebit + " − " + v.vatCredit + " − " + v.withholdings + " − " + v.perceptions, value: balance }
    ], ["Es una conciliación aritmética de importes previamente determinados e ingresados por el usuario. No calcula alícuotas ni valida por sí sola la procedencia legal de créditos, retenciones o percepciones."], ["No sustituye la determinación, revisión ni presentación de la declaración jurada ante ARCA."], { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function inventoryMetrics(inputs) {
    var checked = validate("indicadores-inventario", inputs, {
      quantity: { label: "Cantidad en existencia", min: 0 },
      unitCost: { label: "Costo unitario", min: 0 },
      averageInventoryValue: { label: "Inventario promedio valorizado", required: false, min: 0, defaultValue: null },
      costOfGoodsSold: { label: "Costo de ventas del período", required: false, min: 0, defaultValue: null },
      periodDays: { label: "Días del período", required: false, min: 1, max: 366, integer: true, defaultValue: 365 }
    });
    if (!checked.ok) return checked;
    var v = checked.values;
    var value = v.quantity * v.unitCost;
    var warnings = [];
    var turnover = null;
    var coverage = null;
    if (v.averageInventoryValue !== null && v.costOfGoodsSold !== null && v.averageInventoryValue > 0) {
      turnover = v.costOfGoodsSold / v.averageInventoryValue;
      coverage = v.costOfGoodsSold > 0 ? v.averageInventoryValue / v.costOfGoodsSold * v.periodDays : null;
    } else {
      warnings.push("Para calcular rotación y cobertura, completá inventario promedio y costo de ventas del período.");
    }
    return result("indicadores-inventario", inputs, {
      currentStockValue: value,
      inventoryTurnover: turnover,
      daysOfInventoryCoverage: coverage
    }, [
      { label: "Valorización de existencia", expression: "Cantidad × costo unitario", substitution: v.quantity + " × " + v.unitCost, value: value },
      { label: "Rotación de inventario", expression: "Costo de ventas del período ÷ inventario promedio valorizado", substitution: v.costOfGoodsSold === null || v.averageInventoryValue === null ? "Faltan datos del período" : v.costOfGoodsSold + " ÷ " + v.averageInventoryValue, value: turnover },
      { label: "Cobertura en días", expression: "Inventario promedio ÷ costo de ventas × días del período", substitution: coverage === null ? "Faltan datos o el costo de ventas es cero" : v.averageInventoryValue + " ÷ " + v.costOfGoodsSold + " × " + v.periodDays, value: coverage }
    ], warnings, ["El método de valuación del inventario debe definirse antes de usar los resultados contables.", "Rotación y cobertura requieren un inventario promedio y un costo de ventas del mismo período."], { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function inflationAdjustment(inputs) {
    var checked = validate("ajuste-inflacion", inputs, {
      historicalAmount: { label: "Importe histórico", min: 0 },
      originIndex: { label: "Índice de origen", min: 0.0000001 },
      closingIndex: { label: "Índice de cierre", min: 0.0000001 }
    });
    if (!checked.ok) return checked;
    var v = checked.values;
    var coefficient = v.closingIndex / v.originIndex;
    var adjusted = v.historicalAmount * coefficient;
    return result("ajuste-inflacion", inputs, {
      adjustmentCoefficient: coefficient,
      adjustedAmount: adjusted,
      adjustmentDifference: adjusted - v.historicalAmount
    }, [
      { label: "Coeficiente de actualización", expression: "Índice de cierre ÷ índice de origen", substitution: v.closingIndex + " ÷ " + v.originIndex, value: coefficient },
      { label: "Importe actualizado", expression: "Importe histórico × coeficiente", substitution: v.historicalAmount + " × " + coefficient, value: adjusted },
      { label: "Diferencia de actualización", expression: "Importe actualizado − importe histórico", substitution: adjusted + " − " + v.historicalAmount, value: adjusted - v.historicalAmount }
    ], ["Los índices deben provenir de una fuente oficial, corresponder al método y período aplicables y conservar evidencia de origen y fecha."], ["El motor no descarga ni selecciona automáticamente índices oficiales en esta versión; el usuario debe informar los índices verificados.", "El cálculo es matemático y no determina por sí solo el tratamiento contable o impositivo aplicable."], { currency: inputs.currency || "ARS", period: inputs.period, sourceReferences: inputs.sourceReferences || [] });
  }

  function financialSnapshot(inputs, outputs, formulas, warnings, assumptions) {
    return result("diagnostico-financiero", inputs, outputs, formulas, warnings, assumptions, { currency: inputs.currency || "ARS", period: inputs.period });
  }

  function auditEntry(calculation, context) {
    var source = calculation || {};
    var ctx = context || {};
    return {
      id: "calc-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9),
      engine: "NUBENTA Calculation Engine",
      engineVersion: VERSION,
      calculator: source.calculator || "calculo",
      companyId: ctx.companyId || root.NUBENTA_ACTIVE_COMPANY_ID || null,
      companyName: ctx.companyName || (root.NUBENTA_ACTIVE_COMPANY && root.NUBENTA_ACTIVE_COMPANY.name) || null,
      userId: ctx.userId || root.NUBENTA_USER_ID || null,
      period: source.period || null,
      currency: source.currency || "ARS",
      inputs: clone(source.inputs || {}),
      outputs: clone(source.outputs || {}),
      formulas: clone(source.formulas || []),
      warnings: clone(source.warnings || []),
      assumptions: clone(source.assumptions || []),
      errors: clone(source.errors || []),
      missingInputs: clone(source.missingInputs || []),
      sourceReferences: clone(source.sourceReferences || []),
      computedAt: source.computedAt || new Date().toISOString()
    };
  }

  var api = {
    version: VERSION,
    maxHistory: MAX_HISTORY,
    breakEven: breakEven,
    projectEvaluation: projectEvaluation,
    straightLineDepreciation: straightLineDepreciation,
    loanAmortization: loanAmortization,
    vatBalance: vatBalance,
    inventoryMetrics: inventoryMetrics,
    inflationAdjustment: inflationAdjustment,
    financialSnapshot: financialSnapshot,
    auditEntry: auditEntry
  };

  root.NUBENTA_CALC = api;
})(window);

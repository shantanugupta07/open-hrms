package com.openorg.hrms.payroll.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.payroll.model.Payslip;
import com.openorg.hrms.payroll.model.PayslipStatus;
import com.openorg.hrms.payroll.model.SalaryStructure;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PayrollServiceTest {

    private final PayrollService service = new PayrollService(null, null, null);

    @Test
    void computesGrossTaxDeductionsAndNetPayAccurately() {
        Employee emp = new Employee();
        emp.setFirstName("Alice");
        emp.setLastName("Chen");

        SalaryStructure s = new SalaryStructure();
        s.setEmployee(emp);
        s.setCurrency("USD");
        s.setBaseSalary(new BigDecimal("8500.00"));
        s.setHousingAllowance(new BigDecimal("1000.00"));
        s.setTransportAllowance(new BigDecimal("500.00"));
        s.setOtherAllowances(BigDecimal.ZERO);
        s.setTaxDeductionPercent(new BigDecimal("20.00"));
        s.setOtherDeductions(new BigDecimal("150.00"));

        Payslip p = service.computePayslip(s, 2026, 12);

        assertThat(p.getGrossPay()).isEqualByComparingTo("10000.00");
        assertThat(p.getTaxDeduction()).isEqualByComparingTo("2000.00");
        assertThat(p.getTotalDeductions()).isEqualByComparingTo("2150.00");
        assertThat(p.getNetPay()).isEqualByComparingTo("7850.00");
        assertThat(p.getStatus()).isEqualTo(PayslipStatus.GENERATED);
    }
}

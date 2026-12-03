package com.openorg.hrms.employee.service;

import com.openorg.hrms.employee.dto.HolidayRequest;
import com.openorg.hrms.employee.model.Holiday;
import com.openorg.hrms.employee.repository.HolidayRepository;
import com.openorg.hrms.shared.exception.ConflictException;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HolidayService {

    private final HolidayRepository holidayRepository;

    public HolidayService(HolidayRepository holidayRepository) {
        this.holidayRepository = holidayRepository;
    }

    @Transactional(readOnly = true)
    public List<HolidayRequest.Response> listAll(Integer year) {
        List<Holiday> holidays = (year != null)
                ? holidayRepository.findByHolidayDateBetweenOrderByHolidayDateAsc(
                        LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31))
                : holidayRepository.findAllByOrderByHolidayDateAsc();
        return holidays.stream().map(HolidayRequest.Response::from).toList();
    }

    @Transactional
    public HolidayRequest.Response create(HolidayRequest request) {
        if (holidayRepository.existsByHolidayDate(request.holidayDate())) {
            throw new ConflictException("A holiday already exists on " + request.holidayDate());
        }
        Holiday holiday = new Holiday();
        holiday.setHolidayDate(request.holidayDate());
        holiday.setName(request.name().trim());
        holiday.setOptionalHoliday(Boolean.TRUE.equals(request.optionalHoliday()));
        return HolidayRequest.Response.from(holidayRepository.save(holiday));
    }

    @Transactional
    public void createIfAbsent(LocalDate date, String name, boolean optional) {
        if (!holidayRepository.existsByHolidayDate(date)) {
            Holiday h = new Holiday();
            h.setHolidayDate(date);
            h.setName(name);
            h.setOptionalHoliday(optional);
            holidayRepository.save(h);
        }
    }
}

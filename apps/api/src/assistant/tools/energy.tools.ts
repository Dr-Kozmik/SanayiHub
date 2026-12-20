import { managesZone } from '../../auth/actor.js';
import { tool, period, fact } from './shared.js';
export const energyTools = [
  'get_my_energy_summary',
  'get_energy_anomalies',
  'compare_energy_periods',
  'get_authorized_zone_energy_aggregate',
].map((name) =>
  tool(name, period, async (s, { days = 7 }) => {
    const aggregate = name === 'get_authorized_zone_energy_aggregate';
    if (aggregate ? !managesZone(s.actor, s.zoneId) : s.actor.companyZoneId !== s.zoneId) return [];
    const r = await s.services.energy.summary(s.actor, s.zoneId, days, !aggregate);
    const src = 'energy/summary?zoneId=' + s.zoneId + '&days=' + days;
    if (aggregate)
      return r.aggregate && !r.aggregate.suppressed && 'kwh' in r.aggregate
        ? [{...fact('Bölge toplamı', r.aggregate.kwh + ' kWh', src),metrics:[{label:'Toplam tüketim',value:r.aggregate.kwh??null,unit:'kWh'}]}]
        : [];
    if (r.totalKwh === null) return [];
    const origin = r.origins.join(', ');
    if (name === 'get_energy_anomalies') return r.anomalies.map((a) => fact(a.name, a.detail, src, origin));
    if (name === 'compare_energy_periods')
      return r.perCompany.flatMap((c) =>
        c.changePct === null ? [] : [{...fact(c.name, 'Önceki döneme göre %' + c.changePct, src, origin),companyId:c.companyId,metrics:[{label:'Önceki döneme göre değişim',value:c.changePct,unit:'%'}]}],
      );
    return [
      {
        type: 'energy',
        title: days + ' günlük tüketim',
        detail: r.totalKwh + ' kWh',
        origin,
        source: src,
        daily: r.daily,
        metrics:[{label:'Toplam elektrik',value:r.totalKwh,unit:'kWh'},{label:'Ölçülen tesis',value:r.measuredCount,unit:'adet'}],
        action: 'SHOW_ENERGY_CHART',
      },
    ];
  }),
);

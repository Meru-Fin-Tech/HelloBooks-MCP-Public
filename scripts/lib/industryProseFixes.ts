/**
 * Corrections to the workbook generator's prose, applied on every regeneration.
 *
 * The workbook maps the catalog's `revRecognition` codes to text too coarsely:
 * it drops half of compound codes (a salon's memberships became "at the point
 * of sale"), calls every over-time basis percentage-of-completion, and prints
 * some codes raw. Its shared tax text also omits Canada, a supported country.
 *
 * Each phrase below only spells out what the catalog code already says. It is
 * still pre-SME, like the rest of the prose. Codes not listed keep the
 * workbook's wording.
 */

const OVER_TIME = 'recognise over time as the service is provided';

export const REV_RECOGNITION_TEXT: Record<string, string> = {
  'PointInTime+WarrantyOverTime':
    'recognise product sales at the point of sale, and separately sold warranties over the warranty period',
  'PointInTime+SubscriptionRatable':
    'recognise product sales at the point of sale, and spread subscription fees over the term through deferred revenue',
  'PointInTime+SubscriptionOverTime':
    'recognise one-off sales at the point of sale, and spread subscription fees over the term through deferred revenue',
  'PointInTime+MembershipOverTime':
    'recognise services and product sales when provided, and spread membership fees over the membership term through deferred revenue',
  'PointInTime+PersistencyOverTime':
    'recognise placement commission at a point in time, and persistency-linked commission over time',
  'PointInTime_IAP+SubscriptionOverTime':
    'recognise one-off in-app purchases at the point of sale, and spread subscription fees over the term through deferred revenue',
  'RentalOverTime+FVAdjustments':
    'recognise rental income over the lease term, and record fair-value changes on investment property separately',
  'Retainer+PerformancePIT':
    'recognise retainer fees over the retainer period, and performance fees when they are earned',
  'Over-timeOnJobCompletion':
    'recognise as each job is completed',
  'PointInTime_OnPossession_OR_POC':
    'recognise either on handing over possession or by percentage of completion, depending on the contract',
  'Over-timeRatable':
    'spread subscription fees evenly over the term through deferred revenue',
  'T&M_OR_POC':
    'recognise time-and-material work as it is performed, and fixed-price work by percentage of completion',
  'T&M_OR_Milestone':
    'recognise time-and-material work as it is performed, and milestone contracts as milestones are met',
  'Over-time_OR_PointInTime':
    'recognise ongoing services over time, and one-off sales or engagements at a point in time',
  'Subscription_OR_T&M':
    'spread subscription fees over the term through deferred revenue, and recognise time-and-material work as it is performed',
  'Subscription_OR_Usage':
    'spread subscription fees over the term through deferred revenue, and recognise usage-based fees as usage occurs',
  'Over-time': OVER_TIME,
  'Over-time_Term': 'recognise fees over the school term, holding fees received in advance as deferred revenue',
  'Over-time_BatchDuration': 'recognise fees over the batch duration, holding fees received in advance as deferred revenue',
  'Over-time_CourseDuration': 'recognise fees over the course duration, holding fees received in advance as deferred revenue',
  'Over-time_Semester': 'recognise fees over the semester, holding fees received in advance as deferred revenue',
  'Over-time_MonthlyAUMFee': 'recognise assets-under-management fees month by month as the service is provided',
  CommissionPointInTime:
    'recognise only the commission as revenue, at the point of sale',
  'Over-time_PerProject+GrantConditionMet':
    'recognise project funding over the project, and conditional grants when their conditions are met',
  EIR: 'recognise interest income using the effective interest rate (EIR) method',
};

interface Prose {
  id: string;
  revRecognition: string;
  shortAnswer: string;
  sections: { revenueRecognition: string; taxAndCompliance: string };
}

const SHORT_ANSWER_BASIS = /(inventory, ).*(, and uses accounts such as )/;

/** Return `record` with the corrections applied. Applying it twice changes nothing. */
export function applyProseFixes<T extends Prose>(record: T): T {
  const phrase = REV_RECOGNITION_TEXT[record.revRecognition];
  let { shortAnswer } = record;
  const sections = { ...record.sections };

  if (phrase) {
    if (!SHORT_ANSWER_BASIS.test(shortAnswer)) {
      throw new Error(`${record.id}: shortAnswer no longer has the expected shape`);
    }
    shortAnswer = shortAnswer.replace(
      SHORT_ANSWER_BASIS,
      (_m, before: string, after: string) => `${before}${phrase}${after}`,
    );
    sections.revenueRecognition =
      `Revenue recognition: ${phrase} (catalog basis: ${record.revRecognition}).`;
  }
  sections.taxAndCompliance = sections.taxAndCompliance.replace(
    'US sales tax, AU/NZ/SG GST',
    'US sales tax, Canada GST/HST, AU/NZ/SG GST',
  );
  return { ...record, shortAnswer, sections };
}

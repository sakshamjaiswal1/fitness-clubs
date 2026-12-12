-- Add UPI ID column to gym.settings so fee collection reminders include it across devices.
alter table gym.settings
  add column if not exists upi_id text not null default '';

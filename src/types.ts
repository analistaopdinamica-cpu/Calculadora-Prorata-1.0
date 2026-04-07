export interface Attachment {
  name: string;
  type: string;
  data: string;
}

export interface MaintenanceItem {
  id: string;
  name: string;
  quantity: number;
  unitValue: number;
  lastChangeKM: number;
  expectedKM: number;
  includeLabor: boolean;
  laborValue: number;
  isAvaria: boolean;
  photos: string[];
}

export interface VehicleData {
  plate: string;
  currentKM: number;
  clientName: string;
  idSinistro: string;
  model: string;
  showObservation: boolean;
  observation: string;
  hideCriteria: boolean;
}

export interface CalculationResult {
  totalCost: number;
  usageProportion: number;
  lesseeShare: number;
  rentalShare: number;
}

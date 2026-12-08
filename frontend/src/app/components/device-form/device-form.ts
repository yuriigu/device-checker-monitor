import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { DeviceService } from '../../services/device.service';
import {
  BrandResponse,
  CatalogService,
  ModelResponse,
  PlaceResponse,
  RoleResponse,
} from '../../services/catalog.service';
import { ActivatedRoute, Router } from '@angular/router';

const IP_PATTERN = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/;
const MAC_PATTERN = /^([0-9A-Fa-f]{2}[:-]?){5}[0-9A-Fa-f]{2}$/;

@Component({
  imports: [ReactiveFormsModule],
  standalone: true,
  selector: 'app-device-form',
  styleUrl: './device-form.css',
  templateUrl: './device-form.html',
})
export class DeviceForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly deviceService = inject(DeviceService);
  private readonly catalogService = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  deviceForm: FormGroup;
  isSubmitting = signal(false);
  isEditing = false;
  private existingDeviceRoles: Array<{
    idRole: number;
    timeStart: string;
    timeEnd: string;
    active: boolean | null;
  }> = [];

  brands = signal<BrandResponse[]>([]);
  allModels = signal<ModelResponse[]>([]);
  selectedBrandId = signal<number | null>(null);
  places = signal<PlaceResponse[]>([]);
  roles = signal<RoleResponse[]>([]);

  // Filtra os modelos pelo idBrand selecionado (ou mostra todos se nenhum fabricante estiver escolhido)
  filteredModels = computed(() => {
    const brandId = this.selectedBrandId();
    if (brandId === null) {
      return this.allModels();
    }
    return this.allModels().filter((m) => m.idBrand === brandId);
  });

  private readonly baseInputClass =
    'mt-1 block w-full rounded-md border bg-slate-950 px-3 py-2 text-sm text-slate-100 ' +
    'placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-400';

  constructor() {
    this.deviceForm = this.fb.group({
      name: ['', Validators.required],
      idBrand: [null, Validators.required],
      idModel: [null],
      ipAddress: ['', [Validators.required, Validators.pattern(IP_PATTERN)]],
      macAddress: ['', Validators.pattern(MAC_PATTERN)],
      idPlace: [null, Validators.required],
      idRole: [null, Validators.required],
    });
  }

  ngOnInit(): void {
    forkJoin({
      brands: this.catalogService.getBrands(),
      models: this.catalogService.getModels(),
      places: this.catalogService.getPlaces(),
      roles: this.catalogService.getRoles(),
    }).subscribe({
      next: ({ brands, models, places, roles }) => {
        this.brands.set(brands);
        this.allModels.set(models);
        this.places.set(places);
        this.roles.set(roles);
        const id = this.route.snapshot.paramMap.get('id');
        if (id) {
          this.isEditing = true;
          this.deviceService.getDevice(Number(id)).subscribe({
            next: (device) => {
              this.selectedBrandId.set(device.idBrand);
              this.existingDeviceRoles = device.deviceRoles.map((deviceRole: {
                idRole: number;
                timeStart: string;
                timeEnd: string;
                active: boolean | null;
              }) => ({
                idRole: deviceRole.idRole,
                timeStart: deviceRole.timeStart,
                timeEnd: deviceRole.timeEnd,
                active: deviceRole.active,
              }));
              this.deviceForm.patchValue({
                name: device.name,
                idBrand: device.idBrand,
                idModel: device.idModel,
                ipAddress: device.ipAddress,
                macAddress: device.macAddress,
                idPlace: device.idPlace,
                idRole: device.deviceRoles[0]?.idRole ?? null,
              });
            },
            error: (err) => console.error('Erro ao carregar dispositivo:', err),
          });
        }
      },
    });

    this.deviceForm.get('idBrand')?.valueChanges.subscribe((brandId: number | null) => {
      this.selectedBrandId.set(brandId);
      this.deviceForm.get('idModel')?.setValue(null);
    });
  }

  onSubmit() {
    if (this.deviceForm.invalid) {
      this.deviceForm.markAllAsTouched();
      return;
    }

    const formValues = this.deviceForm.value;

    const payload: Record<string, unknown> = {
      name: formValues.name.trim(),
      idBrand: Number(formValues.idBrand),
      ipAddress: formValues.ipAddress.trim(),
      idPlace: Number(formValues.idPlace),
      macAddress: null,
      deviceRoles: this.deviceRolesForSave(Number(formValues.idRole)),
    };

    if (formValues.idModel) {
      payload['idModel'] = Number(formValues.idModel);
    }

    if (formValues.macAddress && formValues.macAddress.trim() !== '') {
      payload['macAddress'] = formValues.macAddress.trim();
    }

    this.isSubmitting.set(true);

    const id = this.route.snapshot.paramMap.get('id');
    const request = id
      ? this.deviceService.updateDevice(Number(id), payload)
      : this.deviceService.createDevice(payload);

    request.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.router.navigate(['/inventario']);
      },
      error: (err) => {
        console.error('Erro ao salvar dispositivo:', err);
        const errorMsg = err.error?.details
          ? err.error.details.join(', ')
          : err.error?.message || 'Erro desconhecido';
        alert('Erro ao salvar: ' + errorMsg);
        this.isSubmitting.set(false);
      },
    });
  }

  onCancel() {
    if (this.isEditing) {
      this.router.navigate(['/inventario']);
      return;
    }
    this.deviceForm.reset();
    this.selectedBrandId.set(null);
  }

  private deviceRolesForSave(selectedRoleId: number): Array<{
    idRole: number;
    timeStart: string;
    timeEnd: string;
    active: boolean | null;
  }> {
    if (!this.isEditing || this.existingDeviceRoles.length === 0) {
      return [{
        idRole: selectedRoleId,
        timeStart: '08:00:00',
        timeEnd: '18:00:00',
        active: true,
      }];
    }

    const updatedRoles = this.existingDeviceRoles.map((deviceRole, index) => ({
      ...deviceRole,
      idRole: index === 0 ? selectedRoleId : deviceRole.idRole,
    }));
    return updatedRoles.filter((deviceRole, index, roles) =>
      roles.findIndex((candidate) => candidate.idRole === deviceRole.idRole) === index
    );
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.deviceForm.get(fieldName);
    return !!(field && field.invalid && (field.touched || field.dirty));
  }

  fieldClass(fieldName: string): string {
    if (this.isFieldInvalid(fieldName)) {
      return this.baseInputClass + ' border-red-500';
    }
    return this.baseInputClass + ' border-slate-700';
  }
}

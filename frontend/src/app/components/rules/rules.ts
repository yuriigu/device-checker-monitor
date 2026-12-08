import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { RulesService } from '../../services/rules.service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './rules.html',
  styleUrl: './rules.css',
})
export class RulesComponent implements OnInit {
  RulesComponent: FormGroup;
  isSubmitting = false;
  isEditing = false;
  private ruleId: number | null = null;

  // Ajuste os 'value' para baterem exatamente com as constantes do enum RuleSeverity no Java
  severities = [
    { label: 'Informativo', value: 'INFORMATIVO' },
    { label: 'Aviso', value: 'AVISO' },
    { label: 'Crítico', value: 'CRITICO' },
  ];

  constructor(
    private fb: FormBuilder,
    private rulesService: RulesService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.RulesComponent = this.fb.group({
      name: ['', Validators.required],
      requester: ['', Validators.required],
      occurrence: ['', Validators.required],
      severity: ['', Validators.required],
      applyToAll: [false],
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }

    this.ruleId = Number(id);
    this.isEditing = true;
    this.rulesService.getRule(this.ruleId).subscribe({
      next: (rule) => this.RulesComponent.patchValue({
        name: rule.name,
        requester: rule.requester,
        occurrence: rule.occurrence,
        severity: rule.severity,
        applyToAll: rule.applyToAll,
      }),
      error: (err: unknown) => console.error('Erro ao carregar regra:', err),
    });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.RulesComponent.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  fieldClass(fieldName: string): string {
    const base =
      'mt-1 block w-full rounded-md border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2';
    return this.isFieldInvalid(fieldName)
      ? `${base} border-red-500 focus:ring-red-500`
      : `${base} border-slate-700 focus:ring-amber-400`;
  }

  onSubmit() {
    if (this.RulesComponent.invalid) {
      this.RulesComponent.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const request = this.ruleId === null
      ? this.rulesService.createRule(this.RulesComponent.value)
      : this.rulesService.updateRule(this.ruleId, this.RulesComponent.value);

    request.subscribe({
      next: (response) => {
        console.log(this.isEditing ? 'Regra atualizada com sucesso!' : 'Regra criada com sucesso!', response);
        this.isSubmitting = false;
        if (this.isEditing) {
          this.router.navigate(['/inventario']);
        } else {
          this.RulesComponent.reset({ applyToAll: false });
        }
      },
      error: (err) => {
        console.error('Erro ao salvar regra:', err);
        this.isSubmitting = false;
      },
    });
  }

  onCancel() {
    if (this.isEditing) {
      this.router.navigate(['/inventario']);
      return;
    }
    this.RulesComponent.reset({ applyToAll: false });
  }
}

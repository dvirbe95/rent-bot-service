import { Component, OnInit } from '@angular/core';
import { CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { ClientLeadService, ClientLead } from '../../../core/services/client-lead.service';
import { MatSnackBar } from '@angular/material/snack-bar';

interface KanbanColumn {
  id: string;
  title: string;
  leads: ClientLead[];
}

@Component({
  selector: 'app-kanban-board',
  templateUrl: './kanban-board.component.html',
  styleUrls: ['./kanban-board.component.scss']
})
export class KanbanBoardComponent implements OnInit {
  loading = true;
  columns: KanbanColumn[] = [
    { id: 'INTERESTED', title: 'לידים חדשים / מתעניינים', leads: [] },
    { id: 'VIEWED_PROPERTY', title: 'ביקרו בנכס', leads: [] },
    { id: 'NEGOTIATION', title: 'במשא ומתן', leads: [] },
    { id: 'CONTRACT_SIGNED', title: 'טיוטת חוזה / חתימה', leads: [] },
    { id: 'CLOSED', title: 'עסקה נסגרה 🎉', leads: [] }
  ];

  constructor(
    private leadService: ClientLeadService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadLeads();
  }

  loadLeads(): void {
    this.loading = true;
    this.leadService.getAll().subscribe({
      next: (response) => {
        const allLeads: ClientLead[] = response.leads || [];
        
        // Reset leads in columns
        this.columns.forEach(col => col.leads = []);

        // Distribute leads to columns
        allLeads.forEach(lead => {
          let targetColumn: KanbanColumn | undefined;
          
          switch (lead.status) {
            case 'NEW':
            case 'INTERESTED':
              targetColumn = this.columns.find(c => c.id === 'INTERESTED');
              break;
            case 'VIEWING_SCHEDULED':
            case 'VIEWED_PROPERTY':
              targetColumn = this.columns.find(c => c.id === 'VIEWED_PROPERTY');
              break;
            case 'CONTRACT_SIGNED':
              targetColumn = this.columns.find(c => c.id === 'CONTRACT_SIGNED');
              break;
            case 'NEGOTIATION':
              targetColumn = this.columns.find(c => c.id === 'NEGOTIATION');
              break;
            case 'CLOSED':
            case 'DEAL_CLOSED':
              targetColumn = this.columns.find(c => c.id === 'CLOSED');
              break;
            default:
              // For LOST or others, we might ignore or put in first column
              break;
          }

          if (targetColumn) {
            targetColumn.leads.push(lead);
          }
        });
        
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading leads for Kanban:', err);
        this.snackBar.open('שגיאה בטעינת לידים', 'סגור', { duration: 3000 });
        this.loading = false;
      }
    });
  }

  drop(event: CdkDragDrop<ClientLead[]>): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      const lead = event.previousContainer.data[event.previousIndex];
      const newStatus = event.container.id;

      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );

      // Update backend
      this.leadService.updateStatus(lead.id, { status: newStatus }).subscribe({
        next: () => {
          this.snackBar.open(`הסטטוס של ${lead.tenantName || 'הליד'} עודכן ל-${this.getStatusName(newStatus)}`, 'סגור', { duration: 2000 });
        },
        error: (err) => {
          console.error('Error updating lead status:', err);
          this.snackBar.open('שגיאה בעדכון הסטטוס', 'סגור', { duration: 3000 });
          // Revert if needed
          this.loadLeads();
        }
      });
    }
  }

  getStatusName(status: string): string {
    const col = this.columns.find(c => c.id === status);
    return col ? col.title : status;
  }

  getConnectedTo(): string[] {
    return this.columns.map(c => c.id);
  }
}

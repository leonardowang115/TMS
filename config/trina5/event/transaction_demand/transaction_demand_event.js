function logmsg(msg) {
    common.getLogger("**********transaction_demand_event.js**********").info(msg);
}

//导入运力需求之前
eventHandlers.insert_transaction_demand_before = function ($, event) {
        var data = event.data.data;
        var logger=common.getLogger("********insert_transaction_demand_before********")
        var header=data.header
        logmsg("====更新之前的data为"+common.toJson(data.line))
        if ((header.is_attachment_bidding=='1' || header.is_attachment_bidding=='是') && common.isNullOrEmpty(header.tender_annex)){
            throw '是否附件招标为是时，招标附件不能为空;'
        }else{
            if (!common.isNullOrEmpty(data.line)){
                var lines=data.line.rows
                logmsg("====更新之前的data为"+common.toJson(lines))
                if(header.execute_bu =='TBU' && header.data_source=='国际' ){
                    if(lines.inco_term.toString().indexOf('C')==0){
                        if(lines.equipment_code=='整箱' ){
                            if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                                throw '国际支架-整箱,C条款预计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(header.total_recruitment_amount)){
                                throw '国际支架-整箱,C组条款合计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.quantity)){
                                throw '国际支架-整箱,C组条款数量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                                throw '国际支架-整箱,C组条款起运港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.dest_of_source_location_name)){
                                throw '国际支架-整箱,C组条款目的港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.inco_term)){
                                throw '国际支架-整箱,C组条款贸易条款不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.delivery_time)){
                                throw '国际支架-整箱,C组条款货好时间不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_etd)){
                                throw '国际支架-整箱,C组条款客户要求ETD不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_port)){
                                throw '国际支架-整箱,C组条款客户要求ETA PORT不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际支架-整箱,C组条款备注不能为空;'
                            }
                        }
                        if(lines.equipment_code=='LCL' || lines.equipment_code=='AIR' ){
                            if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                                throw '国际支架-LCL/AIR, C组条款预计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(header.total_recruitment_amount)){
                                throw '国际支架-LCL/AIR,C组条款合计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.packaging_specifications)){
                                throw '国际支架-LCL/AIR,C组条款包装规格不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                                throw '国际支架-LCL/AIR,C组条款起运港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.dest_location_name)){
                                throw '国际支架-LCL/AIR,C组条款目的地不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.inco_term)){
                                throw '国际支架-LCL/AIR,C组条款贸易条款不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.delivery_time)){
                                throw '国际支架-LCL/AIR,C组条款货好时间不能为空;'
                            }if (common.isNullOrEmpty(lines.require_etd)){
                                throw '国际支架-LCL/AIR,C组条款客户要求ETD不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_port)){
                                throw '国际支架-LCL/AIR,C组条款客户要求ETA PORT不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际支架-LCL/AIR,C组条款备注不能为空;'
                            }
                        }
                    }
                    if(lines.inco_term.toString().indexOf('D')==0){
                        if(lines.equipment_code=='整箱' ){
                            if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                                throw '国际支架-整箱,D组条款预计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(header.total_recruitment_amount)){
                                throw '国际支架-整箱,D组条款合计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.quantity)){
                                throw '国际支架-整箱,D数量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                                throw '国际支架-整箱,D组条款起运港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.dest_location_name)){
                                throw '国际支架-整箱,D组条款目的地不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.inco_term)){
                                throw '国际支架-整箱,D组条款贸易条款不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.delivery_time)){
                                throw '国际支架-整箱,D组条款货好时间不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_etd)){
                                throw '国际支架-整箱,D组条款客户要求ETD不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_port)){
                                throw '国际支架-整箱,D组条款客户要求ETA PORT不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_site)){
                                throw '国际支架-整箱,D组条款客户要求ETA SITE不能为空;'
                            }

                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际支架-整箱,D组条款备注不能为空;'
                            }
                        }
                        if(lines.equipment_code=='LCL' || lines.equipment_code=='AIR' ){
                            if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                                throw '国际支架-LCL/AIR, C/D/F组条款预计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(header.total_recruitment_amount)){
                                throw '国际支架-LCL/AIR,D组条款合计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.packaging_specifications)){
                                throw '国际支架-LCL/AIR,D组条款包装规格不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                                throw '国际支架-LCL/AIR,D组条款起运港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.dest_location_name)){
                                throw '国际支架-LCL/AIR,D组条款目的地不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.inco_term)){
                                throw '国际支架-LCL/AIR,D组条款贸易条款不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.delivery_time)){
                                throw '国际支架-LCL/AIR,D组条款货好时间不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_etd)){
                                throw '国际支架-LCL/AIR,D组条款客户要求ETD不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_port)){
                                throw '国际支架-LCL/AIR,D组条款客户要求ETA PORT不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_site)){
                                throw '国际支架-LCL/AIR,D组条款客户要求ETA SITE不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际支架-LCL/AIR,D组条款备注不能为空;'
                            }

                        }
                    }
                    if(lines.inco_term.toString().indexOf('F')==0){
                        if(lines.equipment_code=='LCL' || lines.equipment_code=='AIR' ){
                            if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                                throw '国际支架-LCL/AIR, F组条款预计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(header.total_recruitment_amount)){
                                throw '国际支架-LCL/AIR,F组条款合计招标量不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.packaging_specifications)){
                                throw '国际支架-LCL/AIR,F组条款包装规格不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                                throw '国际支架-LCL/AIR,F组条款起运港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_dest_location_name)){
                                throw '国际支架-LCL/AIR,F组条款目的港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.inco_term)){
                                throw '国际支架-LCL/AIR,F组条款贸易条款不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.delivery_time)){
                                throw '国际支架-LCL/AIR,F组条款货好时间不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际支架-LCL/AIR,F组条款备注不能为空;'
                            }
                        }
                    }
                }
                if(header.execute_bu =='TBU' && header.data_source=='国内' ){
                    if(lines.equipment_code=='按托' ){
                        if (common.isNullOrEmpty(lines.packaging_specifications)){
                            throw '国内支架-按托,包装规格不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.is_high_speed)){
                            throw '国内支架-按托,是否高速不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.start_time)){
                            throw '国内支架-按托,运输开始时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.dest_location_name)){
                            throw '国内支架-按托,目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.end_time)){
                            throw '国内支架-按托,运输结束时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.transportation_efficiency)){
                            throw '国内支架-按托,运输时效不能为空;'
                        }
                    }
                    if(lines.equipment_code=='整车' ){
                        if (common.isNullOrEmpty(lines.quantity)){
                            throw '国内支架-整车,数量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.weight)){
                            throw '国内支架-整车,货重不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.is_high_speed)){
                            throw '国内支架-整车,是否高速不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.start_time)){
                            throw '国内支架-整车,运输开始时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.end_time)){
                            throw '国内支架-整车,运输结束时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.transportation_efficiency)){
                            throw '国内支架-整车,运输时效不能为空;'
                        }
                    }
                }
                if(header.execute_bu =='CMBU' && header.data_source=='国际' ){
                    if(lines.equipment_code=='整箱'){
                        if (common.isNullOrEmpty(lines.quantity)){
                            throw '国际组件-整箱,数量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.hs_code)){
                            throw '国际组件-整箱,HS CODE不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.estimated_value_of_goods)){
                            throw '国际组件-整箱,预计货值不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.weight)){
                            throw '国际组件-整箱,货重不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                            throw '国际组件-整箱,起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.port_of_dest_location_name)){
                            throw '国际组件-整箱,目的港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.inco_term)){
                            throw '国际组件-整箱,贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.delivery_time)){
                            throw '国际组件-整箱,货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.require_etd)){
                            throw '国际组件-整箱,客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.require_eta_port)){
                            throw '国际组件-整箱,客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.require_eta_site)){
                            throw '国际组件-整箱,客户要求ETA SITE不能为空;'
                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际组件-整箱,备注不能为空;'
                            }

                        }
                        if((lines.equipment_code=='LCL' || lines.equipment_code=='AIR')){
                            if (common.isNullOrEmpty(lines.packaging_specifications)){
                                throw '国际组件-LCL/AIR,包装规格不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.hs_code)){
                                throw '国际组件-LCL/AIR,HS CODE不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.estimated_value_of_goods)){
                                throw '国际组件-LCL/AIR,预计货值不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.weight)){
                                throw '国际组件-LCL/AIR,货重不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.port_of_source_location_name)){
                                throw '国际组件-LCL/AIR,起运港/机场不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.inco_term)){
                                throw '国际组件-LCL/AIR,贸易条款不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.delivery_time)){
                                throw '国际组件-LCL/AIR,货好时间不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_etd)){
                                throw '国际组件-LCL/AIR,客户要求ETD不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_port)){
                                throw '国际组件-LCL/AIR,客户要求ETA PORT不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.require_eta_site)){
                                throw '国际组件-LCL/AIR,客户要求ETA SITE不能为空;'
                            }
                            if (common.isNullOrEmpty(lines.remark)){
                                throw '国际组件-LCL/AIR,备注不能为空;'
                            }
                        }
                    }
                    if(header.execute_bu =='CMBU' && header.data_source=='国内' ){
                        if (common.isNullOrEmpty(lines.max_model)){
                            throw '国内组件,最大车型不能为空;'
                        }

                        if (common.isNullOrEmpty(lines.weight)){
                            throw ',货重不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.is_high_speed)){
                            throw '国内组件,是否高速不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.dest_location_name)){
                            throw '国内组件,目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.quantity_of_goods)){
                            throw '国内组件,货量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines.remark)){
                            throw '国内组件,备注不能为空;'
                        }

                    }
                    if (!common.isNullOrEmpty(lines.source_location_name)){
                        var list=$.queryService.select("location").eq("location_xid",lines.source_location_name).findAll();
                        if (list.length<=0){
                            throw '起始地填写不正确,请检查或维护基础数据;'
                        }
                    }else{
                        throw '起始地不能为空;'
                    }

                    if (!common.isNullOrEmpty(lines.dest_location_name)){
                        var list=$.queryService.select("location").eq("location_xid",lines.dest_location_name).findAll();
                        if (list.length<=0){
                            throw '目的地填写不正确,请检查或维护基础数据;'
                        }
                    }else{
                        throw '目的地不能为空;'
                    }
                    if (!common.isNullOrEmpty(lines.product_name)){
                        var list=$.queryService.select("md_product").eq("code",lines.product_name).findAll();
                        if (list.length<=0){
                            throw '货物名称不正确,请检查或维护基础数据;'
                        }
                    }else{
                        throw '货物名称不能为空;'
                    }
                }
            }
        }
        //头字段校验
        if (common.isNullOrEmpty(header.transaction_demand_no)){
            header.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        }
        if (common.isNullOrEmpty(header.execute_bu)){
            throw 'BU不能为空;'
        }

        if (header.is_attachment_bidding=='否') {
            if (common.isNullOrEmpty(header.transportation_type)) {
                throw '运输类型不能为空;'
            }

        }
}
//运力需求更新
eventHandlers.update_transaction_demand_before = function ($, event) {
    logmsg("运力需求更新")
    var data = event.data.data;
    var header=data.header
    //头字段校验
    if (common.isNullOrEmpty(header.transaction_demand_no)){
        header.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
    }
    if ((header.is_attachment_bidding=='1' || header.is_attachment_bidding=='是') && common.isNullOrEmpty(header.tender_annex)){
        throw '是否附件招标为是时，招标附件不能为空;'
    }
}


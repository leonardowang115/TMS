function logmsg(msg) {
    common.getLogger("**********transaction_demand_event.js**********").info(msg);
}

//导入运力需求之前
eventHandlers.insert_transaction_demand_before = function ($, event) {
        var data = event.data.data;
        var logger=common.getLogger("********insert_transaction_demand_before********")
        var header=data.header
        var lines=data.lines.rows
        logmsg("----头数据为"+common.toJson(header))
        logmsg("----明细数据为"+common.toJson(lines))
        logger.info("lines:"+common.isNullOrEmpty(lines))
        if ((header.is_attachment_bidding=='1' || header.is_attachment_bidding=='是') && common.isNullOrEmpty(header.tender_annex)){
            throw '是否附件招标为是时，招标附件不能为空;'
        }else if ((header.is_attachment_bidding=='0' || header.is_attachment_bidding=='否') && lines.length<=0){
            throw '是否附件招标为否时，运力明细不能为空;'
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
            if (common.isNullOrEmpty(header.inco_term)) {
                throw '贸易条款不能为空;'
            }

        }

        if (header.is_attachment_bidding=='0' || header.is_attachment_bidding=='否'){
            if(header.execute_bu =='TBU' && header.data_source=='国际' ){
                logmsg('国际支架')
                if(lines[0].inco_term.toString().indexOf('C')==0){
                    logmsg('国际支架-C条款')
                    if(header.transportation_type=='整箱' ){
                        logmsg('国际支架-整箱,C条款预计招标量不能为空;')
                        if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                            throw '国际支架-整箱,C条款预计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(header.total_recruitment_amount)){
                            throw '国际支架-整箱,C组条款合计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].quantity)){
                            throw '国际支架-整箱,C组条款数量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际支架-整箱,C组条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_dest_location_name)){
                            throw '国际支架-整箱,C组条款目的港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)){
                            throw '国际支架-整箱,C组条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)){
                            throw '国际支架-整箱,C组条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)){
                            throw '国际支架-整箱,C组条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)){
                            throw '国际支架-整箱,C组条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].remark)){
                            throw '国际支架-整箱,C组条款备注不能为空;'
                        }
                    }
                    if(header.transportation_type=='LCL' || header.transportation_type=='AIR' ){
                        if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                            throw '国际支架-LCL/AIR, C组条款预计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(header.total_recruitment_amount)){
                            throw '国际支架-LCL/AIR,C组条款合计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].packaging_specifications)){
                            throw '国际支架-LCL/AIR,C组条款包装规格不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际支架-LCL/AIR,C组条款起运港/机场不能为空;'
                        }
                        // if (common.isNullOrEmpty(lines[0].dest_location_name)){
                        //     throw '国际支架-LCL/AIR,C组条款目的地不能为空;'
                        // }
                        if (common.isNullOrEmpty(lines[0].dest_location_description)){
                            throw '国际支架-LCL/AIR,C组条款目的地地址不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)){
                            throw '国际支架-LCL/AIR,C组条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)){
                            throw '国际支架-LCL/AIR,C组条款货好时间不能为空;'
                        }if (common.isNullOrEmpty(lines[0].require_etd)){
                            throw '国际支架-LCL/AIR,C组条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)){
                            throw '国际支架-LCL/AIR,C组条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].remark)){
                            throw '国际支架-LCL/AIR,C组条款备注不能为空;'
                        }
                    }
                }
                if(lines[0].inco_term.toString().indexOf('D')==0){
                    if(header.transportation_type=='整箱' ){
                        if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                            throw '国际支架-整箱,D组条款预计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(header.total_recruitment_amount)){
                            throw '国际支架-整箱,D组条款合计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].quantity)){
                            throw '国际支架-整箱,D数量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际支架-整箱,D组条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)){
                            throw '国际支架-整箱,D组条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)){
                            throw '国际支架-整箱,D组条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)){
                            throw '国际支架-整箱,D组条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)){
                            throw '国际支架-整箱,D组条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)){
                            throw '国际支架-整箱,D组条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_site)){
                            throw '国际支架-整箱,D组条款客户要求ETA SITE不能为空;'
                        }

                        if (common.isNullOrEmpty(lines[0].remark)){
                            throw '国际支架-整箱,D组条款备注不能为空;'
                        }
                    }
                    if(header.transportation_type=='LCL' || header.transportation_type=='AIR' ){
                        if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                            throw '国际支架-LCL/AIR, C/D/F组条款预计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(header.total_recruitment_amount)){
                            throw '国际支架-LCL/AIR,D组条款合计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].packaging_specifications)){
                            throw '国际支架-LCL/AIR,D组条款包装规格不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际支架-LCL/AIR,D组条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)){
                            throw '国际支架-LCL/AIR,D组条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)){
                            throw '国际支架-LCL/AIR,D组条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)){
                            throw '国际支架-LCL/AIR,D组条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)){
                            throw '国际支架-LCL/AIR,D组条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)){
                            throw '国际支架-LCL/AIR,D组条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_site)){
                            throw '国际支架-LCL/AIR,D组条款客户要求ETA SITE不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].remark)){
                            throw '国际支架-LCL/AIR,D组条款备注不能为空;'
                        }

                    }
                }
                if(lines[0].inco_term.toString().indexOf('F')==0){
                    if(header.transportation_type=='LCL' || header.transportation_type=='AIR' ){
                        if (common.isNullOrEmpty(header.expected_recruitment_volume)){
                            throw '国际支架-LCL/AIR, F组条款预计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(header.total_recruitment_amount)){
                            throw '国际支架-LCL/AIR,F组条款合计招标量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].packaging_specifications)){
                            throw '国际支架-LCL/AIR,F组条款包装规格不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际支架-LCL/AIR,F组条款起运港/机场不能为空;'
                        }
                        // if (common.isNullOrEmpty(lines[0].port_of_dest_location_name)){
                        //     throw '国际支架-LCL/AIR,F组条款目的港/机场不能为空;'
                        // }
                        if (common.isNullOrEmpty(lines[0].inco_term)){
                            throw '国际支架-LCL/AIR,F组条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)){
                            throw '国际支架-LCL/AIR,F组条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].remark)){
                            throw '国际支架-LCL/AIR,F组条款备注不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_description)){
                            throw '国际支架-LCL/AIR,F组条款目的地地址不能为空;'
                        }
                    }
                }
            }
            if(header.execute_bu =='TBU' && header.data_source=='国内' ){
                if(header.transportation_type=='按托' ){
                    if (common.isNullOrEmpty(lines[0].packaging_specifications)){
                        throw '国内支架-按托,包装规格不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].is_high_speed)){
                        throw '国内支架-按托,是否高速不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].start_time)){
                        throw '国内支架-按托,运输开始时间不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].dest_location_name)){
                        throw '国内支架-按托,目的地不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].end_time)){
                        throw '国内支架-按托,运输结束时间不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].transportation_efficiency)){
                        throw '国内支架-按托,运输时效不能为空;'
                    }
                }
                if(header.transportation_type=='整车' ){
                    if (common.isNullOrEmpty(lines[0].quantity)){
                        throw '国内支架-整车,数量不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].weight)){
                        throw '国内支架-整车,货重不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].is_high_speed)){
                        throw '国内支架-整车,是否高速不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].start_time)){
                        throw '国内支架-整车,运输开始时间不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].end_time)){
                        throw '国内支架-整车,运输结束时间不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].transportation_efficiency)){
                        throw '国内支架-整车,运输时效不能为空;'
                    }
                }
            }

            if(header.execute_bu =='CMBU' && header.data_source=='国际' ){
                if(lines[0].inco_term.toString().indexOf('C')==0){
                    if(header.transportation_type=='整箱'){
                        if (common.isNullOrEmpty(lines[0].source_location_name)){
                            throw '国际组件-整箱,C条款起始地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)){
                            throw '国际组件-整箱,C条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].equipment_name)){
                            throw '国际组件-整箱,C条款车型箱型能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际组件-整箱,C条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].quantity)){
                            throw '国际组件-整箱,C条款数量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].unit)){
                            throw '国际组件-整箱,C条款单位不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                            throw '国际组件-整箱,C条款起运港/机场名称不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_dest_location_name)){
                            throw '国际组件-整箱,C条款目的港/机场名称不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_tim)){
                            throw '国际组件-整箱,C条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)){
                            throw '国际组件-整箱,C条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)){
                            throw '国际组件-整箱,C条款客户要求ETD不能为空;'
                        }

                        /*if (common.isNullOrEmpty(lines[0].require_eta_site)){
                            throw '国际组件-整箱,客户要求ETA SITE不能为空;'
                            if (common.isNullOrEmpty(lines[0].remark)){
                                throw '国际组件-整箱,备注不能为空;'
                            }

                        }*/
                }
                    // if((header.quipment_code=='LCL' || header.transportation_type=='AIR')){
                    //     if (common.isNullOrEmpty(lines[0].packaging_specifications)){
                    //         throw '国际组件-LCL/AIR,包装规格不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].weight)){
                    //         throw '国际组件-LCL/AIR,货重不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                    //         throw '国际组件-LCL/AIR,起运港/机场不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].inco_term)){
                    //         throw '国际组件-LCL/AIR,贸易条款不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].delivery_time)){
                    //         throw '国际组件-LCL/AIR,货好时间不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].require_etd)){
                    //         throw '国际组件-LCL/AIR,客户要求ETD不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].require_eta_port)){
                    //         throw '国际组件-LCL/AIR,客户要求ETA PORT不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].require_eta_site)){
                    //         throw '国际组件-LCL/AIR,客户要求ETA SITE不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].remark)){
                    //         throw '国际组件-LCL/AIR,备注不能为空;'
                    //     }
                    // }

            }
                if(lines[0].inco_term.toString().indexOf('D')==0){
                    if(header.transportation_type=='整箱') {
                        if (common.isNullOrEmpty(lines[0].source_location_name)) {
                            throw '国际组件-整箱,D条款起始地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_description)){
                            throw '国际组件-整箱,D条款目的地地址不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].equipment_name)) {
                            throw '国际组件-整箱,D条款车型箱型能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)) {
                            throw '国际组件-整箱,D条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].quantity)) {
                            throw '国际组件-整箱,D条款数量不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].unit)) {
                            throw '国际组件-整箱,D条款单位不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)) {
                            throw '国际组件-整箱,D条款起运港/机场名称不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_dest_location_name)) {
                            throw '国际组件-整箱,D条款目的港/机场名称不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_tim)) {
                            throw '国际组件-整箱,D条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)) {
                            throw '国际组件-整箱,D条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)) {
                            throw '国际组件-整箱,D条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_site)) {
                            throw '国际组件-整箱,D条款客户要求ETA SITE不能为空;'
                        }
                    }
                }
                if(lines[0].inco_term.toString().indexOf('C')==0){
                    if((header.quipment_code=='LCL' || header.transportation_type=='AIR')) {
                        if (common.isNullOrEmpty(lines[0].source_location_name)) {
                            throw '国际组件-LCL/AIR,C条款起始地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)) {
                            throw '国际组件-LCL/AIR,C条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].packaging_specifications)) {
                            throw '国际组件-LCL/AIR,C条款件毛体不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].unit)) {
                            throw '国际组件-LCL/AIR,C条款单位不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)) {
                            throw '国际组件-LCL/AIR,C条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)) {
                            throw '国际组件-LCL/AIR,C条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)) {
                            throw '国际组件-LCL/AIR,C条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)) {
                            throw '国际组件-LCL/AIR,C条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)) {
                            throw '国际组件-LCL/AIR,C条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)) {
                            throw '国际组件-LCL/AIR,C条款客户要求ETA PORT不能为空;'
                        }
                        // if (common.isNullOrEmpty(lines[0].require_eta_site)){
                        //     throw '国际组件-LCL/AIR,C条款客户要求ETA SITE不能为空;'
                        // }

                    }

                }
                if(lines[0].inco_term.toString().indexOf('D')==0){
                    if((header.quipment_code=='LCL' || header.transportation_type=='AIR')) {
                        if (common.isNullOrEmpty(lines[0].source_location_name)) {
                            throw '国际组件-LCL/AIR,D条款起始地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)) {
                            throw '国际组件-LCL/AIR,D条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].packaging_specifications)) {
                            throw '国际组件-LCL/AIR,D条款件毛体不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].unit)) {
                            throw '国际组件-LCL/AIR,D条款单位不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)) {
                            throw '国际组件-LCL/AIR,D条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)) {
                            throw '国际组件-LCL/AIR,D条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)) {
                            throw '国际组件-LCL/AIR,D条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)) {
                            throw '国际组件-LCL/AIR,D条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)) {
                            throw '国际组件-LCL/AIR,D条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)) {
                            throw '国际组件-LCL/AIR,D条款客户要求ETA PORT不能为空;'
                        }
                        // if (common.isNullOrEmpty(lines[0].require_eta_site)){
                        //     throw '国际组件-LCL/AIR,C条款客户要求ETA SITE不能为空;'
                        // }
                    }
                }
                if(lines[0].inco_term.toString().indexOf('F')==0) {
                    if ((header.quipment_code == 'LCL' || header.transportation_type == 'AIR')) {
                        if (common.isNullOrEmpty(lines[0].source_location_name)) {
                            throw '国际组件-LCL/AIR,F条款起始地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)) {
                            throw '国际组件-LCL/AIR,F条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].packaging_specifications)) {
                            throw '国际组件-LCL/AIR,F条款件毛体不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].unit)) {
                            throw '国际组件-LCL/AIR,F条款单位不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].port_of_source_location_name)) {
                            throw '国际组件-LCL/AIR,F条款起运港/机场不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].dest_location_name)) {
                            throw '国际组件-LCL/AIR,F条款目的地不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].inco_term)) {
                            throw '国际组件-LCL/AIR,F条款贸易条款不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].delivery_time)) {
                            throw '国际组件-LCL/AIR,F条款货好时间不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_etd)) {
                            throw '国际组件-LCL/AIR,F条款客户要求ETD不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_port)) {
                            throw '国际组件-LCL/AIR,F条款客户要求ETA PORT不能为空;'
                        }
                        if (common.isNullOrEmpty(lines[0].require_eta_site)) {
                            throw '国际组件-LCL/AIR,F条款客户要求ETA SITE不能为空;'
                        }
                    }
                    // if((header.quipment_code=='LCL' || header.transportation_type=='AIR')){
                    //     if (common.isNullOrEmpty(lines[0].packaging_specifications)){
                    //         throw '国际组件-LCL/AIR,包装规格不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].weight)){
                    //         throw '国际组件-LCL/AIR,货重不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].port_of_source_location_name)){
                    //         throw '国际组件-LCL/AIR,起运港/机场不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].inco_term)){
                    //         throw '国际组件-LCL/AIR,贸易条款不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].delivery_time)){
                    //         throw '国际组件-LCL/AIR,货好时间不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].require_etd)){
                    //         throw '国际组件-LCL/AIR,客户要求ETD不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].require_eta_port)){
                    //         throw '国际组件-LCL/AIR,客户要求ETA PORT不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].require_eta_site)){
                    //         throw '国际组件-LCL/AIR,客户要求ETA SITE不能为空;'
                    //     }
                    //     if (common.isNullOrEmpty(lines[0].remark)){
                    //         throw '国际组件-LCL/AIR,备注不能为空;'
                    //     }
                    // }

                }
                if(header.execute_bu =='CMBU' && header.data_source=='国内' ){
                    if (common.isNullOrEmpty(lines[0].max_model)){
                        throw '国内组件,最大车型不能为空;'
                    }

                    if (common.isNullOrEmpty(lines[0].weight)){
                        throw ',货重不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].is_high_speed)){
                        throw '国内组件,是否高速不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].dest_location_name)){
                        throw '国内组件,目的地不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].quantity_of_goods)){
                        throw '国内组件,货量不能为空;'
                    }
                    if (common.isNullOrEmpty(lines[0].remark)){
                        throw '国内组件,备注不能为空;'
                    }

                }
                logmsg("产品名称"+lines[0].product_name)
                if (common.isNullOrEmpty(lines[0].product_name)){
                    throw '货物名称不能为空;'
                }
            }
        }
        var location_list=common.arrayList()
        var head_bidding_number=null
        var head_bidding_number_set= new java.util.HashSet()
        lines.forEach(function (line){
            if(common.isNullOrEmpty(line.source_location_id) && !common.isNullOrEmpty(line.source_location_name)){
                location_list=$.queryService.select("md_location").eq("name",line.source_location_name).findAll("id");
                if(location_list.size()>0){
                    line.source_location_id=location_list[0].id
                }
            }
            if(common.isNullOrEmpty(line.dest_location_id) && !common.isNullOrEmpty(line.dest_location_name)){
                location_list=$.queryService.select("md_location").eq("name",line.dest_location_name).findAll("id");
                if(location_list.size()>0){
                    line.dest_location_id=location_list[0].id
                }
            }
            if(common.isNullOrEmpty(line.port_of_source_location_id) && !common.isNullOrEmpty(line.port_of_source_location_name)){
                location_list=$.queryService.select("md_location").eq("name",line.port_of_source_location_name).findAll("id");
                if(location_list.size()>0){
                    line.port_of_source_location_id=location_list[0].id
                }
            }
            if(common.isNullOrEmpty(line.port_of_dest_location_id) && !common.isNullOrEmpty(line.port_of_dest_location_name)){
                location_list=$.queryService.select("md_location").eq("name",line.port_of_dest_location_name).findAll("id");
                if(location_list.size()>0){
                    line.port_of_dest_location_id=location_list[0].id
                }
            }
            if(!common.isNullOrEmpty(line.bidding_number)){
                head_bidding_number_set.add(line.bidding_number)
            }
        })
        if(head_bidding_number_set.size()>0){
            header.bidding_number=head_bidding_number_set.toString().replace("[","").replace("]","").replaceAll(",","/")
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

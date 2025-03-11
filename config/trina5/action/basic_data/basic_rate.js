/**
* 国际目的港费用
* 描述: 1、国际目的港费用导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_dest_port_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际目的港费用导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
      //====查询一次币种,放入map对比====
      var cyNewlist = common.arrayList();
      var cyList = $.queryService.select("rate_currency").findAll();
      cyList.forEach(function(cy){
         cyNewlist.add(cy.code);
      });
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var totleMap = common.hashMap();
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        if (new Date(row.effective_date).getTime() >= new Date(row.expiration_date).getTime()) {
            throw '生效日期不能晚于或等于失效日期'
          }   
          var lineInsertL = common.arrayList();//插入数据
          var lineUpdateL = common.arrayList();//更新数据
          var rateList = $.queryService.select("tm_basic_rate").eq("rate_mark",row.rate_mark).eq("rate_name","国际目的港费用").find();
        if(rateList ==null){ 
            lines.forEach(function(aux){
                if(cyNewlist.indexOf(aux.currency) === -1){
                    throw "币种["+aux.currency+"]基础数据不存在";
                 }
                aux.put("equipment",row.equipment);
                aux.put("equipment_id",row.equipment_id);
                if(aux.cost_type == "目的港拖车单票"){ 
                    row.put("dest_trailer_per", aux.price)
                }else if(aux.cost_type == "目的港拖车单价"){ 
                    row.put("dest_trailer_fees", aux.price)
                }else if(aux.cost_type == "目的港单票费用"){ 
                    row.put("dest_per_bl", aux.price)
                }else if(aux.cost_type == "目的港单柜费用"){ 
                    row.put("dest_per_container", aux.price)
                }
            })  
            //查询明细和头数据;batchInsert批量插入暂时报错
           $.queryService.insert("tm_basic_rate_import", rows[i]); 
        }else{
            var coatist = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",rateList.id).findAll();
            var lineMap = common.hashMap();
            coatist.forEach(function(aux){
                aux.put("equipment",row.equipment);
                aux.put("equipment_id",row.equipment_id); 
               lineMap.put(aux.cost_type,aux);
            })
           //更新明细数据
            lines.forEach(function(self){    
                if(cyNewlist.indexOf(self.currency) === -1){
                    throw "币种["+self.currency+"]基础数据不存在";
                 }
                self.put("equipment",row.equipment);
                self.put("equipment_id",row.equipment_id); 
                totleMap.put("equipment", row.equipment);
                totleMap.put("equipment_id", row.equipment_id);
                if(self.cost_type=="目的港拖车单票"){
                    if (lineMap.get("目的港拖车单票").cost_type!=self.cost_type) {
                        totleMap.put("dest_trailer_per", self.price);
                        lineInsertL.add(self);
                    }else { 
                        totleMap.put("dest_trailer_per", self.price)
                        lineMap.get("目的港拖车单票").price = self.price;
                        lineMap.get("目的港拖车单票").currency = self.currency;//币种
                        lineMap.get("目的港拖车单票").custom_arg1 = self.custom_arg1;//计价方式
                        lineUpdateL.add(lineMap.get("目的港拖车单票"));
                    }
                }
               
             if(self.cost_type=="目的港拖车单价"){  
                if (lineMap.get("目的港拖车单价").cost_type!=self.cost_type) {
                    totleMap.put("dest_trailer_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("dest_trailer_fees", self.price)
                    lineMap.get("目的港拖车单价").price = self.price;
                    lineMap.get("目的港拖车单价").currency = self.currency;//币种
                    lineMap.get("目的港拖车单价").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("目的港拖车单价"));
                }
              }
              if(self.cost_type=="目的港单票费用"){  
                if (lineMap.get("目的港单票费用").cost_type!=self.cost_type) {
                    totleMap.put("dest_per_bl", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("dest_per_bl", self.price)
                    lineMap.get("目的港单票费用").price = self.price;
                    lineMap.get("目的港单票费用").currency = self.currency;//币种
                    lineMap.get("目的港单票费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("目的港单票费用"));
                }
             }
    
             if(self.cost_type=="目的港单柜费用"){  
                if (lineMap.get("目的港单柜费用").cost_type!=self.cost_type) {
                    totleMap.put("dest_per_container", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("dest_per_container", self.price)
                    lineMap.get("目的港单柜费用").price = self.price;
                    lineMap.get("目的港单柜费用").currency = self.currency;//币种
                    lineMap.get("目的港单柜费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("目的港单柜费用"));
                }
             }
             
          }) 
            $.queryService.createUpdate("tm_basic_rate").set(totleMap).eq("id", rateList.id).update(); 
         }
          //更新明细或者头
          if (lineInsertL.length > 0) {
            $.queryService.batchInsert("tm_basic_line_rate",lineInsertL);
            }
        if (lineUpdateL.length > 0) {
            $.queryService.batchUpdate("tm_basic_line_rate",lineUpdateL, "price","currency","custom_arg1","equipment","equipment_id");
        }
      }
}


/**
* 国际运费(海陆空)
* 描述: 1、国际运费(海陆空)导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_transport_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际运费(海陆空)导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
      //====查询一次币种,放入map对比====
      var cyNewlist = common.arrayList();
      var cyList = $.queryService.select("rate_currency").findAll();
      cyList.forEach(function(cy){
         cyNewlist.add(cy.code);
      });
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var totleMap = common.hashMap();
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据 
        if (new Date(row.effective_date).getTime() >= new Date(row.expiration_date).getTime()) {
            throw '生效日期不能晚于或等于失效日期'
          }   
          var lineInsertL = common.arrayList();//插入数据
          var lineUpdateL = common.arrayList();//更新数据
          var rateList = $.queryService.select("tm_basic_rate").eq("rate_mark",row.rate_mark).eq("rate_name","国际运费(海、陆、空)").find();
        if(rateList ==null){ 
            lines.forEach(function(aux){
                if(cyNewlist.indexOf(aux.currency) === -1){
                    throw "币种["+aux.currency+"]基础数据不存在";
                 }
                aux.put("equipment",row.equipment);
                aux.put("equipment_id",row.equipment_id);
                if(aux.cost_type == "海运费单价"){ row.put("sea_container_fees", aux.price)
                }else if(aux.cost_type == "海运单票费用"){ row.put("sea_vote_fees", aux.price)
                }else if(aux.cost_type == "空运费"){ row.put("air_unit_price", aux.price)
                }else if(aux.cost_type == "空运单票费用"){ row.put("air_single_vote", aux.price)
                }else if(aux.cost_type == "国际陆运单柜费用"){ row.put("land_unit_price", aux.price)
                }else if(aux.cost_type == "国际陆运单票费用"){ row.put("land_single_vote", aux.price)
                }else if(aux.cost_type == "国际铁路单柜费用"){ row.put("rail_unit_price", aux.price)
                }else if(aux.cost_type == "国际铁路单票费用"){ row.put("rail_single_vote", aux.price)
                }else if(aux.cost_type == "操作费"){ row.put("operation_fees", aux.price)
                }
            })  
            //查询明细和头数据;batchInsert批量插入暂时报错
        $.queryService.insert("tm_basic_rate_import", rows[i]); 
        }else{
            var coatist = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",rateList.id).findAll();
            var lineMap = common.hashMap();
            coatist.forEach(function(aux){
                aux.put("equipment",row.equipment);
                aux.put("equipment_id",row.equipment_id); 
               lineMap.put(aux.cost_type,aux);
            })
           //更新明细数据
            lines.forEach(function(self){   
                if(cyNewlist.indexOf(self.currency) === -1){
                    throw "币种["+self.currency+"]基础数据不存在";
                 } 
                self.put("equipment",row.equipment);
                self.put("equipment_id",row.equipment_id);   
                totleMap.put("equipment", row.equipment);
                totleMap.put("equipment_id", row.equipment_id);          
                if(self.cost_type=="海运费单价"){
                    if (lineMap.get("海运费单价").cost_type!=self.cost_type) {
                        totleMap.put("sea_container_fees", self.price);
                        lineInsertL.add(self);
                    }else { 
                        totleMap.put("sea_container_fees", self.price)
                        lineMap.get("海运费单价").price = self.price;
                        lineMap.get("海运费单价").currency = self.currency;//币种
                        lineMap.get("海运费单价").custom_arg1 = self.custom_arg1;//计价方式
                        lineUpdateL.add(lineMap.get("海运费单价"));
                    }
                }
               
             if(self.cost_type=="海运单票费用"){  
                if (lineMap.get("海运单票费用").cost_type!=self.cost_type) {
                    totleMap.put("sea_vote_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("sea_vote_fees", self.price)
                    lineMap.get("海运单票费用").price = self.price;
                    lineMap.get("海运单票费用").currency = self.currency;//币种
                    lineMap.get("海运单票费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("海运单票费用"));
                }
              }
              if(self.cost_type=="空运费"){  
                if (lineMap.get("空运费").cost_type!=self.cost_type) {
                    totleMap.put("air_unit_price", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("air_unit_price", self.price)
                    lineMap.get("空运费").price = self.price;
                    lineMap.get("空运费").currency = self.currency;//币种
                    lineMap.get("空运费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("空运费"));
                }
             }
    
             if(self.cost_type=="空运单票费用"){  
                if (lineMap.get("空运单票费用").cost_type!=self.cost_type) {
                    totleMap.put("air_single_vote", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("air_single_vote", self.price)
                    lineMap.get("空运单票费用").price = self.price;
                    lineMap.get("空运单票费用").currency = self.currency;//币种
                    lineMap.get("空运单票费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("空运单票费用"));
                }
             }
            
             if(self.cost_type=="国际陆运单柜费用"){  
                if (lineMap.get("国际陆运单柜费用").cost_type!=self.cost_type) {
                    totleMap.put("land_unit_price", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("land_unit_price", self.price)
                    lineMap.get("国际陆运单柜费用").price = self.price;
                    lineMap.get("国际陆运单柜费用").currency = self.currency;//币种
                    lineMap.get("国际陆运单柜费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("国际陆运单柜费用"));
                }
             }
    
             if(self.cost_type=="国际陆运单票费用"){  
                if (lineMap.get("国际陆运单票费用").cost_type!=self.cost_type) {
                    totleMap.put("land_single_vote", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("land_single_vote", self.price)
                    lineMap.get("国际陆运单票费用").price = self.price;
                    lineMap.get("国际陆运单票费用").currency = self.currency;//币种
                    lineMap.get("国际陆运单票费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("国际陆运单票费用"));
                }
            }
    
            if(self.cost_type=="国际铁路单柜费用"){  
                if (lineMap.get("国际铁路单柜费用").cost_type!=self.cost_type) {
                    totleMap.put("rail_unit_price", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("rail_unit_price", self.price)
                    lineMap.get("国际铁路单柜费用").price = self.price;
                    lineMap.get("国际铁路单柜费用").currency = self.currency;//币种
                    lineMap.get("国际铁路单柜费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("国际铁路单柜费用"));
                }
            }
    
            if(self.cost_type=="国际铁路单票费用"){  
                if (lineMap.get("国际铁路单票费用").cost_type!=self.cost_type) {
                    totleMap.put("rail_single_vote", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("rail_single_vote", self.price)
                    lineMap.get("国际铁路单票费用").price = self.price;
                    lineMap.get("国际铁路单票费用").currency = self.currency;//币种
                    lineMap.get("国际铁路单票费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("国际铁路单票费用"));
                }
            }
    
            if(self.cost_type=="操作费"){  
                if (lineMap.get("操作费").cost_type!=self.cost_type) {
                    totleMap.put("operation_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("operation_fees", self.price)
                    lineMap.get("操作费").price = self.price;
                    lineMap.get("操作费").currency = self.currency;//币种
                    lineMap.get("操作费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("操作费"));
                }
            }
           
          }) 
            $.queryService.createUpdate("tm_basic_rate").set(totleMap).eq("id", rateList.id).update(); 
         }
          //更新明细或者头
          if (lineInsertL.length > 0) {
            $.queryService.batchInsert("tm_basic_line_rate",lineInsertL);
            }
        if (lineUpdateL.length > 0) {
            $.queryService.batchUpdate("tm_basic_line_rate",lineUpdateL, "price","currency","custom_arg1","equipment","equipment_id");
        }
      }
}



/**
* 国际起运港港杂费
* 描述: 1、国际起运港港杂费导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_port_rate_search_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际起运港港杂费导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
      //====查询一次币种,放入map对比====
      var cyNewlist = common.arrayList();
      var cyList = $.queryService.select("rate_currency").findAll();
      cyList.forEach(function(cy){
         cyNewlist.add(cy.code);
      });
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var totleMap = common.hashMap();
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        if (new Date(row.effective_date).getTime() >= new Date(row.expiration_date).getTime()) {
            throw '生效日期不能晚于或等于失效日期'
          }   
          var lineInsertL = common.arrayList();//插入数据
          var lineUpdateL = common.arrayList();//更新数据
          var rateList = $.queryService.select("tm_basic_rate").eq("rate_mark",row.rate_mark).eq("rate_name","国际起运港港杂费").find();
          if(rateList ==null){
                lines.forEach(function(aux){
                    if(cyNewlist.indexOf(aux.currency) === -1){
                        throw "币种["+aux.currency+"]基础数据不存在";
                     }
                    aux.put("equipment",row.equipment);
                    aux.put("equipment_id",row.equipment_id);
                    if(aux.cost_type == "报关费"){ row.put("customs_charges", aux.price)
                    }else if(aux.cost_type == "THC"){ row.put("thc", aux.price)
                    }else if(aux.cost_type == "订舱费"){ row.put("booking_fees", aux.price)
                    }else if(aux.cost_type == "文件费"){ row.put("doc_fees", aux.price)
                    }else if(aux.cost_type == "封志"){ row.put("seal_fees", aux.price)
                    }else if(aux.cost_type == "VGM"){ row.put("vgm", aux.price)
                    }else if(aux.cost_type == "舱单费"){ row.put("manifest_fees", aux.price)
                    }else if(aux.cost_type == "安保费"){ row.put("security_fees", aux.price)
                    }else if(aux.cost_type == "港杂费"){ row.put("port_charges", aux.price)
                    }else if(aux.cost_type == "进场费"){ row.put("slotting_fees", aux.price)
                    }else if(aux.cost_type == "单柜费用"){ row.put("per_container_fees", aux.price)
                    }else if(aux.cost_type == "单票费用"){ row.put("per_vote_fees", aux.price)
                    }
                })  
                //查询明细和头数据;batchInsert批量插入暂时报错
            $.queryService.insert("tm_basic_rate_import", rows[i]); 
          }else{
            var coatist = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",rateList.id).findAll();
            var lineMap = common.hashMap();
            coatist.forEach(function(aux){
                aux.put("equipment",row.equipment);
                aux.put("equipment_id",row.equipment_id); 
               lineMap.put(aux.cost_type,aux);
            })
           //更新明细数据
            lines.forEach(function(self){  
                if(cyNewlist.indexOf(self.currency) === -1){
                    throw "币种["+self.currency+"]基础数据不存在";
                 }
                self.put("equipment",row.equipment);
                self.put("equipment_id",row.equipment_id);  
                totleMap.put("equipment", row.equipment);
                totleMap.put("equipment_id", row.equipment_id);             
                if(self.cost_type=="报关费"){
                    if (lineMap.get("报关费").cost_type!=self.cost_type) {
                        totleMap.put("customs_charges", self.price);
                        lineInsertL.add(self);
                    }else { 
                        totleMap.put("customs_charges", self.price)
                        lineMap.get("报关费").price = self.price;
                        lineMap.get("报关费").currency = self.currency;//币种
                        lineMap.get("报关费").custom_arg1 = self.custom_arg1;//计价方式
                        lineUpdateL.add(lineMap.get("报关费"));
                    }
                }
               
             if(self.cost_type=="THC"){  
                if (lineMap.get("THC").cost_type!=self.cost_type) {
                    totleMap.put("thc", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("thc", self.price)
                    lineMap.get("THC").price = self.price;
                    lineMap.get("THC").currency = self.currency;//币种
                    lineMap.get("THC").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("THC"));
                }
              }
              if(self.cost_type=="订舱费"){  
                if (lineMap.get("订舱费").cost_type!=self.cost_type) {
                    totleMap.put("booking_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("booking_fees", self.price)
                    lineMap.get("订舱费").price = self.price;
                    lineMap.get("订舱费").currency = self.currency;//币种
                    lineMap.get("订舱费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("订舱费"));
                }
             }
    
             if(self.cost_type=="文件费"){  
                if (lineMap.get("文件费").cost_type!=self.cost_type) {
                    totleMap.put("doc_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("doc_fees", self.price)
                    lineMap.get("文件费").price = self.price;
                    lineMap.get("文件费").currency = self.currency;//币种
                    lineMap.get("文件费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("文件费"));
                }
             }
            
             if(self.cost_type=="封志"){  
                if (lineMap.get("封志").cost_type!=self.cost_type) {
                    totleMap.put("seal_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("seal_fees", self.price)
                    lineMap.get("封志").price = self.price;
                    lineMap.get("封志").currency = self.currency;//币种
                    lineMap.get("封志").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("封志"));
                }
             }
    
             if(self.cost_type=="VGM"){  
                if (lineMap.get("VGM").cost_type!=self.cost_type) {
                    totleMap.put("vgm", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("vgm", self.price)
                    lineMap.get("VGM").price = self.price;
                    lineMap.get("VGM").currency = self.currency;//币种
                    lineMap.get("VGM").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("VGM"));
                }
            }
    
            if(self.cost_type=="舱单费"){  
                if (lineMap.get("舱单费").cost_type!=self.cost_type) {
                    totleMap.put("manifest_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("manifest_fees", self.price)
                    lineMap.get("舱单费").price = self.price;
                    lineMap.get("舱单费").currency = self.currency;//币种
                    lineMap.get("舱单费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("舱单费"));
                }
            }
    
            if(self.cost_type=="安保费"){  
                if (lineMap.get("安保费").cost_type!=self.cost_type) {
                    totleMap.put("security_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("security_fees", self.price)
                    lineMap.get("安保费").price = self.price;
                    lineMap.get("安保费").currency = self.currency;//币种
                    lineMap.get("安保费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("安保费"));
                }
            }
    
            if(self.cost_type=="港杂费"){  
                if (lineMap.get("港杂费").cost_type!=self.cost_type) {
                    totleMap.put("port_charges", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("port_charges", self.price)
                    lineMap.get("港杂费").price = self.price;
                    lineMap.get("港杂费").currency = self.currency;//币种
                    lineMap.get("港杂费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("港杂费"));
                }
            }
    
            if(self.cost_type=="进场费"){  
                if (lineMap.get("进场费").cost_type!=self.cost_type) {
                    totleMap.put("slotting_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("slotting_fees", self.price)
                    lineMap.get("进场费").price = self.price;
                    lineMap.get("进场费").currency = self.currency;//币种
                    lineMap.get("进场费").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("进场费"));
                }
            }
            if(self.cost_type=="单柜费用"){  
                if (lineMap.get("单柜费用").cost_type!=self.cost_type) {
                    totleMap.put("per_container_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("per_container_fees", self.price)
                    lineMap.get("单柜费用").price = self.price;
                    lineMap.get("单柜费用").currency = self.currency;//币种
                    lineMap.get("单柜费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("单柜费用"));
                }
            }
            if(self.cost_type=="单票费用"){  
                if (lineMap.get("单票费用").cost_type!=self.cost_type) {
                    totleMap.put("per_vote_fees", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("per_vote_fees", self.price)
                    lineMap.get("单票费用").price = self.price;
                    lineMap.get("单票费用").currency = self.currency;//币种
                    lineMap.get("单票费用").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("单票费用"));
                }
            }
           
          }) 
            $.queryService.createUpdate("tm_basic_rate").set(totleMap).eq("id", rateList.id).update(); 
         }
          //更新明细或者头
          if (lineInsertL.length > 0) {
            $.queryService.batchInsert("tm_basic_line_rate",lineInsertL);
            }
        if (lineUpdateL.length > 0) {
            $.queryService.batchUpdate("tm_basic_line_rate",lineUpdateL, "price","currency","custom_arg1","equipment","equipment_id");
        }
      }
}



/**
* 国际拖车费率
* 描述: 1、国际拖车费率导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_trailer_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际拖车费率导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
      //====查询一次币种,放入map对比====
      var cyNewlist = common.arrayList();
      var cyList = $.queryService.select("rate_currency").findAll();
      cyList.forEach(function(cy){
         cyNewlist.add(cy.code);
      });
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var totleMap = common.hashMap();
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据
        if (new Date(row.effective_date).getTime() >= new Date(row.expiration_date).getTime()) {
            throw '生效日期不能晚于或等于失效日期'
          }   
      var lineInsertL = common.arrayList();//插入数据
      var lineUpdateL = common.arrayList();//更新数据
      var rateList = $.queryService.select("tm_basic_rate").eq("rate_mark",row.rate_mark).eq("rate_name","国际拖车费率").find();
      if(rateList ==null){
        lines.forEach(function(aux){
            if(cyNewlist.indexOf(aux.currency) === -1){
                throw "币种["+aux.currency+"]基础数据不存在";
             }
            aux.put("cost_type","内陆运费")
            if(aux.equipment == "20GP"){ row.put("20gp", aux.price)
            }else if(aux.equipment == "20DC"){ row.put("20dc", aux.price)
            }else if(aux.equipment == "20RF"){ row.put("20rf", aux.price)
            }else if(aux.equipment == "20OT"){ row.put("20ot", aux.price)
            }else if(aux.equipment == "20FR"){ row.put("20fr", aux.price)
            }else if(aux.equipment == "40GP"){ row.put("40gp", aux.price)
            }else if(aux.equipment == "40DC"){ row.put("40dc", aux.price)
            }else if(aux.equipment == "40HC"){ row.put("40hc", aux.price)
            }else if(aux.equipment == "40RF"){ row.put("40rf", aux.price)
            }else if(aux.equipment == "40RH"){ row.put("40rh", aux.price)
            }else if(aux.equipment == "40OT"){ row.put("40ot", aux.price)
            }else if(aux.equipment == "40FR"){  row.put("40fr", aux.price)
            }else if(aux.equipment == "45GP"){ row.put("45gp", aux.price)
            }else if(aux.equipment == "45HC"){ row.put("45hc", aux.price)
            }else if(aux.equipment == "45RF"){ row.put("45rf", aux.price)
            }else if(aux.equipment == "45RH"){ row.put("45rh", aux.price)
            }else if(aux.equipment == "LCL"){ row.put("lcl", aux.price)
            }else if(aux.equipment == "AIR"){ row.put("air", aux.price)
            }else if(aux.equipment == "框架箱"){ row.put("large", aux.price)
            }
        })  
        //查询明细和头数据;batchInsert批量插入暂时报错
       $.queryService.insert("tm_basic_rate_import", rows[i]); 
     }else{
        var coatist = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",rateList.id).findAll();
        var lineMap = common.hashMap();
        coatist.forEach(function(aux){
           lineMap.put(aux.equipment,aux);
        })
       //更新明细数据
        lines.forEach(function(self){  
            if(cyNewlist.indexOf(self.currency) === -1){
                throw "币种["+self.currency+"]基础数据不存在";
             }              
            if(self.equipment=="20GP"){
                if (lineMap.get("20GP").equipment!=self.equipment) {
                    totleMap.put("20gp", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("20gp", self.price)
                    lineMap.get("20GP").price = self.price;
                    lineMap.get("20GP").currency = self.currency;//币种
                    lineMap.get("20GP").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("20GP"));
                }
            }
           
         if(self.equipment=="20DC"){  
            if (lineMap.get("20DC").equipment!=self.equipment) {
                totleMap.put("20dc", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("20dc", self.price)
                lineMap.get("20DC").price = self.price;
                lineMap.get("20DC").currency = self.currency;//币种
                lineMap.get("20DC").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("20DC"));
            }
          }
          if(self.equipment=="20OT"){  
            if (lineMap.get("20OT").equipment!=self.equipment) {
                totleMap.put("20ot", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("20ot", self.price)
                lineMap.get("20OT").price = self.price;
                lineMap.get("20OT").currency = self.currency;//币种
                lineMap.get("20OT").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("20OT"));
            }
         }

         if(self.equipment=="20RF"){  
            if (lineMap.get("20RF").equipment!=self.equipment) {
                totleMap.put("20rf", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("20rf", self.price)
                lineMap.get("20RF").price = self.price;
                lineMap.get("20RF").currency = self.currency;//币种
                lineMap.get("20RF").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("20RF"));
            }
         }
        
         if(self.equipment=="20FR"){  
            if (lineMap.get("20FR").equipment!=self.equipment) {
                totleMap.put("20fr", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("20fr", self.price)
                lineMap.get("20FR").price = self.price;
                lineMap.get("20FR").currency = self.currency;//币种
                lineMap.get("20FR").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("20FR"));
            }
         }
         if(self.equipment=="40GP"){  
            if (lineMap.get("40GP").equipment!=self.equipment) {
                totleMap.put("40gp", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40gp", self.price)
                lineMap.get("40GP").price = self.price;
                lineMap.get("40GP").currency = self.currency;//币种
                lineMap.get("40GP").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40GP"));
            }
        }

        if(self.equipment=="40DC"){  
            if (lineMap.get("40DC").equipment!=self.equipment) {
                totleMap.put("40dc", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40dc", self.price)
                lineMap.get("40DC").price = self.price;
                lineMap.get("40DC").currency = self.currency;//币种
                lineMap.get("40DC").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40DC"));
            }
        }

        if(self.equipment=="40HC"){  
            if (lineMap.get("40HC").equipment!=self.equipment) {
                totleMap.put("40hc", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40hc", self.price)
                lineMap.get("40HC").price = self.price;
                lineMap.get("40HC").currency = self.currency;//币种
                lineMap.get("40HC").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40HC"));
            }
        }

        if(self.equipment=="40RF"){  
            if (lineMap.get("40RF").equipment!=self.equipment) {
                totleMap.put("40rf", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40rf", self.price)
                lineMap.get("40RF").price = self.price;
                lineMap.get("40RF").currency = self.currency;//币种
                lineMap.get("40RF").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40RF"));
            }
        }

        if(self.equipment=="40RH"){  
            if (lineMap.get("40RH").equipment!=self.equipment) {
                totleMap.put("40rh", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40rh", self.price)
                lineMap.get("40RH").price = self.price;
                lineMap.get("40RH").currency = self.currency;//币种
                lineMap.get("40RH").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40RH"));
            }
        }
        if(self.equipment=="40OT"){  
            if (lineMap.get("40OT").equipment!=self.equipment) {
                totleMap.put("40ot", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40ot", self.price)
                lineMap.get("40OT").price = self.price;
                lineMap.get("40OT").currency = self.currency;//币种
                lineMap.get("40OT").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40OT"));
            }
        }
        if(self.equipment=="40FR"){  
            if (lineMap.get("40FR").equipment!=self.equipment) {
                totleMap.put("40fr", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("40fr", self.price)
                lineMap.get("40FR").price = self.price;
                lineMap.get("40FR").currency = self.currency;//币种
                lineMap.get("40FR").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("40FR"));
            }
        }
        if(self.equipment=="45GP"){  
            if (lineMap.get("45GP").equipment!=self.equipment) {
                totleMap.put("45gp", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("45gp", self.price)
                lineMap.get("45GP").price = self.price;
                lineMap.get("45GP").currency = self.currency;//币种
                lineMap.get("45GP").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("45GP"));
            }
        }
        if(self.equipment=="45HC"){ 
            if (lineMap.get("45HC").equipment!=self.equipment) {
                totleMap.put("45hc", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("45hc", self.price)
                lineMap.get("45HC").price = self.price;
                lineMap.get("45HC").currency = self.currency;//币种
                lineMap.get("45HC").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("45HC"));
            }
        }

        if(self.equipment=="45RF"){  
            if (lineMap.get("45RF").equipment!=self.equipment) {
                totleMap.put("45rf", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("45rf", self.price)
                lineMap.get("45RF").price = self.price;
                lineMap.get("45RF").currency = self.currency;//币种
                lineMap.get("45RF").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("45RF"));
            }
        }

        if(self.equipment=="45RH"){  
            if (lineMap.get("45RH").equipment!=self.equipment) {
                totleMap.put("45rh", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("45rh", self.price)
                lineMap.get("45RH").price = self.price;
                lineMap.get("45RH").currency = self.currency;//币种
                lineMap.get("45RH").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("45RH"));
            }
        }

        if(self.equipment=="LCL"){  
            if (lineMap.get("LCL").equipment!=self.equipment) {
                totleMap.put("lcl", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("lcl", self.price)
                lineMap.get("LCL").price = self.price;
                lineMap.get("LCL").currency = self.currency;//币种
                lineMap.get("LCL").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("LCL"));
            }
        }

        if(self.equipment=="AIR"){  
            if (lineMap.get("AIR").equipment!=self.equipment) {
                totleMap.put("air", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("air", self.price)
                lineMap.get("AIR").price = self.price;
                lineMap.get("AIR").currency = self.currency;//币种
                lineMap.get("AIR").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("AIR"));
            }
        }

        if(self.equipment=="框架箱"){  
            if (lineMap.get("框架箱").equipment!=self.equipment) {
                totleMap.put("large", self.price);
                lineInsertL.add(self);
            }else { 
                totleMap.put("large", self.price)
                lineMap.get("框架箱").price = self.price;
                lineMap.get("框架箱").currency = self.currency;//币种
                lineMap.get("框架箱").custom_arg1 = self.custom_arg1;//计价方式
                lineUpdateL.add(lineMap.get("框架箱"));
            }
        }
      }) 
        $.queryService.createUpdate("tm_basic_rate").set(totleMap).eq("id", rateList.id).update(); 
     }
      //更新明细或者头
      if (lineInsertL.length > 0) {
        $.queryService.batchInsert("tm_basic_line_rate",lineInsertL);
        }
    if (lineUpdateL.length > 0) {
        $.queryService.batchUpdate("tm_basic_line_rate",lineUpdateL, "price","currency","custom_arg1");
    }
  }
}


/**
* 国内陆运费率
* 描述: 1、国内陆运费率导入
* @param $
* @auth hss 20250303
*/
actions.tm_domestic_land_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国内陆运费率导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行    
      //====查询一次币种,放入map对比====
      var cyNewlist = common.arrayList();
      var cyList = $.queryService.select("rate_currency").findAll();
      cyList.forEach(function(cy){
         cyNewlist.add(cy.code);
      });
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var totleMap = common.hashMap();
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据
        if (new Date(row.effective_date).getTime() >= new Date(row.expiration_date).getTime()) {
            throw '生效日期不能晚于或等于失效日期'
          } 
          var lineInsertL = common.arrayList();//插入数据
          var lineUpdateL = common.arrayList();//更新数据
      var rateList = $.queryService.select("tm_basic_rate").eq("rate_mark",row.rate_mark).eq("rate_name","国内陆运费率").find();
       if(rateList ==null){
            lines.forEach(function(aux){
                if(cyNewlist.indexOf(aux.currency) === -1){
                    throw "币种["+aux.currency+"]基础数据不存在";
                 }
                aux.put("cost_type","单车运费")
                if(aux.equipment == "4M2平板"){  row.put("4m2_flat", aux.price)
                }else if(aux.equipment == "6M8平板"){ row.put("6m8_flat", aux.price)
                }else if(aux.equipment == "9M6平板"){ row.put("9m6_flat", aux.price)
                }else if(aux.equipment == "13M平板"){ row.put("13m_flat", aux.price)
                }else if(aux.equipment == "13M75平板"){ row.put("13m75_flat", aux.price)
                }else if(aux.equipment == "17M5平板"){ row.put("4m2_box", aux.price)
                }else if(aux.equipment == "4M2厢车"){ row.put("4m2_flat", aux.price)
                }else if(aux.equipment == "6M8厢车"){ row.put("6m8_box", aux.price)
                }else if(aux.equipment == "9M6厢车"){ row.put("9m6_box", aux.price)
                }else if(aux.equipment == "13M厢车"){ row.put("13m_box", aux.price)
                }else if(aux.equipment == "16M5厢车"){ row.put("16m5_box", aux.price)
                }else if(aux.equipment == "17M5厢车"){ row.put("17m5_box", aux.price)
                }else if(aux.equipment == "6M8飞翼"){  row.put("6m8_wing", aux.price)
                }else if(aux.equipment == "9M6飞翼"){ row.put("9m6_wing", aux.price)
                }else if(aux.equipment == "13M飞翼"){ row.put("13m_wing", aux.price)
                }else if(aux.equipment == "16M5飞翼"){ row.put("16m5_wing", aux.price)
                }else if(aux.equipment == "17M5飞翼"){ row.put("17m5_wing", aux.price)
                }else if(aux.equipment == "4M2危化品车"){ row.put("4m2_danger", aux.price)
                }else if(aux.equipment == "6M8危化品车"){ row.put("6m8_danger", aux.price)
                }else if(aux.equipment == "6M8恒温车"){ row.put("6m8_ct", aux.price)
                }else if(aux.equipment == "9M6恒温车"){ row.put("9m6_ct", aux.price)
                }else if(aux.equipment == "配载"){ row.put("stowage", aux.price)
                }else if(aux.equipment == "公路按托"){ row.put("gl_pallet", aux.price)
                }else if(aux.equipment == "公铁按托"){ row.put("gt_pallet", aux.price)
                }else if(aux.equipment == "公水按托"){ row.put("gs_pallet", aux.price)
                }
            })  
          //查询明细和头数据;batchInsert批量插入暂时报错
          $.queryService.insert("tm_basic_rate_import", rows[i]); 
       }else{
          var coatist = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",rateList.id).findAll();
            var lineMap = common.hashMap();
            coatist.forEach(function(aux){
               lineMap.put(aux.equipment,aux);
            })
           //更新明细数据
            lines.forEach(function(self){   
                if(cyNewlist.indexOf(self.currency) === -1){
                    throw "币种["+self.currency+"]基础数据不存在";
                 }             
                if(self.equipment=="4M2平板"){
                    if (lineMap.get("4M2平板").equipment!=self.equipment) {
                        totleMap.put("4m2_flat", self.price);
                        lineInsertL.add(self);
                    }else { 
                        totleMap.put("4m2_flat", self.price)
                        lineMap.get("4M2平板").price = self.price;
                        lineMap.get("4M2平板").currency = self.currency;//币种
                        lineMap.get("4M2平板").custom_arg1 = self.custom_arg1;//计价方式
                        lineUpdateL.add(lineMap.get("4M2平板"));
                    }
                }
               
             if(self.equipment=="6M8平板"){  
                if (lineMap.get("6M8平板").equipment!=self.equipment) {
                    totleMap.put("6m8_flat", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("6m8_flat", self.price)
                    lineMap.get("6M8平板").price = self.price;
                    lineMap.get("6M8平板").currency = self.currency;//币种
                    lineMap.get("6M8平板").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("6M8平板"));
                }
              }
              if(self.equipment=="9M6平板"){  
                if (lineMap.get("9M6平板").equipment!=self.equipment) {
                    totleMap.put("9m6_flat", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("9m6_flat", self.price)
                    lineMap.get("9M6平板").price = self.price;
                    lineMap.get("9M6平板").currency = self.currency;//币种
                    lineMap.get("9M6平板").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("9M6平板"));
                }
             }

             if(self.equipment=="13M平板"){  
                if (lineMap.get("13M平板").equipment!=self.equipment) {
                    totleMap.put("13m_flat", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("13m_flat", self.price)
                    lineMap.get("13M平板").price = self.price;
                    lineMap.get("13M平板").currency = self.currency;//币种
                    lineMap.get("13M平板").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("13M平板"));
                }
             }
            
             if(self.equipment=="13M75平板"){  
                if (lineMap.get("13M75平板").equipment!=self.equipment) {
                    totleMap.put("13m75_flat", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("13m75_flat", self.price)
                    lineMap.get("13M75平板").price = self.price;
                    lineMap.get("13M75平板").currency = self.currency;//币种
                    lineMap.get("13M75平板").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("13M75平板"));
                }
             }

             if(self.equipment=="17M5平板"){  
                if (lineMap.get("17M5平板").equipment!=self.equipment) {
                    totleMap.put("17m5_flat", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("17m5_flat", self.price)
                    lineMap.get("17M5平板").price = self.price;
                    lineMap.get("17M5平板").currency = self.currency;//币种
                    lineMap.get("17M5平板").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("17M5平板"));
                }
            }

            if(self.equipment=="4M2厢车"){  
                if (lineMap.get("4M2厢车").equipment!=self.equipment) {
                    totleMap.put("4m2_box", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("4m2_box", self.price)
                    lineMap.get("4M2厢车").price = self.price;
                    lineMap.get("4M2厢车").currency = self.currency;//币种
                    lineMap.get("4M2厢车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("4M2厢车"));
                }
            }

            if(self.equipment=="6M8厢车"){  
                if (lineMap.get("6M8厢车").equipment!=self.equipment) {
                    totleMap.put("6m8_box", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("6m8_box", self.price)
                    lineMap.get("6M8厢车").price = self.price;
                    lineMap.get("6M8厢车").currency = self.currency;//币种
                    lineMap.get("6M8厢车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("6M8厢车"));
                }
            }

            if(self.equipment=="9M6厢车"){  
                if (lineMap.get("9M6厢车").equipment!=self.equipment) {
                    totleMap.put("9m6_box", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("9m6_box", self.price)
                    lineMap.get("9M6厢车").price = self.price;
                    lineMap.get("9M6厢车").currency = self.currency;//币种
                    lineMap.get("9M6厢车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("9M6厢车"));
                }
            }

            if(self.equipment=="13M厢车"){  
                if (lineMap.get("13M厢车").equipment!=self.equipment) {
                    totleMap.put("13m_box", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("13m_box", self.price)
                    lineMap.get("13M厢车").price = self.price;
                    lineMap.get("13M厢车").currency = self.currency;//币种
                    lineMap.get("13M厢车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("13M厢车"));
                }
            }
            if(self.equipment=="16M5厢车"){  
                if (lineMap.get("16M5厢车").equipment!=self.equipment) {
                    totleMap.put("16m5_box", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("16m5_box", self.price)
                    lineMap.get("16M5厢车").price = self.price;
                    lineMap.get("16M5厢车").currency = self.currency;//币种
                    lineMap.get("16M5厢车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("16M5厢车"));
                }
            }
            if(self.equipment=="17M5厢车"){  
                if (lineMap.get("17M5厢车").equipment!=self.equipment) {
                    totleMap.put("17m5_box", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("17m5_box", self.price)
                    lineMap.get("17M5厢车").price = self.price;
                    lineMap.get("17M5厢车").currency = self.currency;//币种
                    lineMap.get("17M5厢车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("17M5厢车"));
                }
            }
            if(self.equipment=="6M8飞翼"){  
                if (lineMap.get("6M8飞翼").equipment!=self.equipment) {
                    totleMap.put("6m8_wing", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("6m8_wing", self.price)
                    lineMap.get("6M8飞翼").price = self.price;
                    lineMap.get("6M8飞翼").currency = self.currency;//币种
                    lineMap.get("6M8飞翼").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("6M8飞翼"));
                }
            }
            if(self.equipment=="9M6飞翼"){ 
                if (lineMap.get("9M6飞翼").equipment!=self.equipment) {
                    totleMap.put("9m6_wing", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("9m6_wing", self.price)
                    lineMap.get("9M6飞翼").price = self.price;
                    lineMap.get("9M6飞翼").currency = self.currency;//币种
                    lineMap.get("9M6飞翼").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("9M6飞翼"));
                }
            }

            if(self.equipment=="13M飞翼"){  
                if (lineMap.get("13M飞翼").equipment!=self.equipment) {
                    totleMap.put("13m_wing", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("13m_wing", self.price)
                    lineMap.get("13M飞翼").price = self.price;
                    lineMap.get("13M飞翼").currency = self.currency;//币种
                    lineMap.get("13M飞翼").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("13M飞翼"));
                }
            }

            if(self.equipment=="16M5飞翼"){  
                if (lineMap.get("16M5飞翼").equipment!=self.equipment) {
                    totleMap.put("16m5_wing", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("16m5_wing", self.price)
                    lineMap.get("16M5飞翼").price = self.price;
                    lineMap.get("16M5飞翼").currency = self.currency;//币种
                    lineMap.get("16M5飞翼").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("16M5飞翼"));
                }
            }

            if(self.equipment=="17M5飞翼"){  
                if (lineMap.get("17M5飞翼").equipment!=self.equipment) {
                    totleMap.put("17m5_wing", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("17m5_wing", self.price)
                    lineMap.get("17M5飞翼").price = self.price;
                    lineMap.get("17M5飞翼").currency = self.currency;//币种
                    lineMap.get("17M5飞翼").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("17M5飞翼"));
                }
            }

            if(self.equipment=="4M2危化品车"){  
                if (lineMap.get("4M2危化品车").equipment!=self.equipment) {
                    totleMap.put("4m2_danger", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("4m2_danger", self.price)
                    lineMap.get("4M2危化品车").price = self.price;
                    lineMap.get("4M2危化品车").currency = self.currency;//币种
                    lineMap.get("4M2危化品车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("4M2危化品车"));
                }
            }

            if(self.equipment=="6M8危化品车"){  
                if (lineMap.get("6M8危化品车").equipment!=self.equipment) {
                    totleMap.put("6m8_danger", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("6m8_danger", self.price)
                    lineMap.get("6M8危化品车").price = self.price;
                    lineMap.get("6M8危化品车").currency = self.currency;//币种
                    lineMap.get("6M8危化品车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("6M8危化品车"));
                }
            }

            if(self.equipment=="6M8恒温车"){  
                if (lineMap.get("6M8恒温车").equipment!=self.equipment) {
                    totleMap.put("6m8_ct", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("6m8_ct", self.price)
                    lineMap.get("6M8恒温车").price = self.price;
                    lineMap.get("6M8恒温车").currency = self.currency;//币种
                    lineMap.get("6M8恒温车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("6M8恒温车"));
                }

            }

            if(self.equipment=="9M6恒温车"){  
                if (lineMap.get("9M6恒温车").equipment!=self.equipment) {
                    totleMap.put("9m6_ct", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("9m6_ct", self.price)
                    lineMap.get("9M6恒温车").price = self.price;
                    lineMap.get("9M6恒温车").currency = self.currency;//币种
                    lineMap.get("9M6恒温车").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("9M6恒温车"));
                }
            }

            if(self.equipment=="配载"){  
                if (lineMap.get("配载").equipment!=self.equipment) {
                    totleMap.put("stowage", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("stowage", self.price)
                    lineMap.get("配载").price = self.price;
                    lineMap.get("配载").currency = self.currency;//币种
                    lineMap.get("配载").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("配载"));
                }
            }

            if(self.equipment=="公路按托"){  
                if (lineMap.get("公路按托").equipment!=self.equipment) {
                    totleMap.put("gl_pallet", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("gl_pallet", self.price)
                    lineMap.get("公路按托").price = self.price;
                    lineMap.get("公路按托").currency = self.currency;//币种
                    lineMap.get("公路按托").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("公路按托"));
                }
            }

            if(self.equipment=="公铁按托"){  
                if (lineMap.get("公铁按托").equipment!=self.equipment) {
                    totleMap.put("gt_pallet", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("gt_pallet", self.price)
                    lineMap.get("公铁按托").price = self.price;
                    lineMap.get("公铁按托").currency = self.currency;//币种
                    lineMap.get("公铁按托").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("公铁按托"));
                }
            }

            if(self.equipment=="公水按托"){ 
                if (lineMap.get("公水按托").equipment!=self.equipment) {
                    totleMap.put("gs_pallet", self.price);
                    lineInsertL.add(self);
                }else { 
                    totleMap.put("gs_pallet", self.price)
                    lineMap.get("公水按托").price = self.price;
                    lineMap.get("公水按托").currency = self.currency;//币种
                    lineMap.get("公水按托").custom_arg1 = self.custom_arg1;//计价方式
                    lineUpdateL.add(lineMap.get("公水按托"));
                }
            }
          }) 
            $.queryService.createUpdate("tm_basic_rate").set(totleMap).eq("id", rateList.id).update(); 
      }
      //更新明细或者头
      if (lineInsertL.length > 0) {
          $.queryService.batchInsert("tm_basic_line_rate",lineInsertL);
      }
      if (lineUpdateL.length > 0) {
          $.queryService.batchUpdate("tm_basic_line_rate",lineUpdateL, "price","currency","custom_arg1");
      }
 }
  
}